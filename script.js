(function () {
  var STORAGE_KEY = "uchet-rashodov-v1";
  var CATEGORIES = ["Еда", "Транспорт", "Дом", "Связь", "Развлечения", "Другое"];
  var MAX_AMOUNT = 100000000;

  var form = document.getElementById("expense-form");
  var dateInput = document.getElementById("date");
  var categorySelect = document.getElementById("category");
  var amountInput = document.getElementById("amount");
  var noteInput = document.getElementById("note");
  var dateError = document.getElementById("date-error");
  var amountError = document.getElementById("amount-error");
  var noteError = document.getElementById("note-error");
  var list = document.getElementById("expense-list");
  var emptyNote = document.getElementById("empty-note");
  var totalsBody = document.getElementById("totals-body");
  var totalsAll = document.getElementById("totals-all");
  var totalsTable = document.getElementById("totals-table");
  var totalsEmpty = document.getElementById("totals-empty");

  var expenses = loadExpenses();
  var lastAddedAt = 0;

  function todayValue() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, "0");
    var day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  /* Сумма: только целые тенге. "4 500", "4500" → 4500. Пусто, буквы, 0, минус, дробь → null. */
  function parseAmount(raw) {
    var text = String(raw == null ? "" : raw).replace(/[\s ]/g, "");
    if (!/^\d+$/.test(text)) {
      return null;
    }
    var value = Number(text);
    if (!Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) {
      return null;
    }
    return value;
  }

  /* Деньги: целые тенге с пробелами между тысячами — "15 000 ₸". */
  function formatMoney(value) {
    var amount = Number.isFinite(value) ? Math.round(value) : 0;
    return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₸";
  }

  /* Дата: хранится как ГГГГ-ММ-ДД, показывается как ДД.ММ.ГГГГ. */
  function formatDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
    return match ? match[3] + "." + match[2] + "." + match[1] : "";
  }

  function isValidDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value || "");
  }

  function loadExpenses() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data)) {
        return [];
      }
      return data.filter(function (item) {
        return item && typeof item.id === "string" &&
          isValidDate(item.date) &&
          CATEGORIES.indexOf(item.category) !== -1 &&
          parseAmount(String(item.amount)) !== null;
      });
    } catch (error) {
      return [];
    }
  }

  function saveExpenses() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
    } catch (error) {
      /* Хранилище недоступно — расходы видны до закрытия страницы. */
    }
  }

  /* Доли в процентах, которые в сумме дают ровно 100%: метод наибольших остатков.
     Остаток процента получают категории с самой большой дробной частью, при равенстве — по порядку CATEGORIES. */
  function percentShares(sums, total) {
    var names = CATEGORIES.filter(function (name) { return sums[name] > 0; });
    var result = {};
    if (!(total > 0) || names.length === 0) {
      return result;
    }
    var used = 0;
    var parts = names.map(function (name) {
      var exact = sums[name] / total * 100;
      var floor = Math.floor(exact);
      used += floor;
      result[name] = floor;
      return { name: name, rest: exact - floor };
    });
    parts.sort(function (a, b) {
      if (b.rest !== a.rest) {
        return b.rest - a.rest;
      }
      return CATEGORIES.indexOf(a.name) - CATEGORIES.indexOf(b.name);
    });
    for (var i = 0; i < 100 - used && i < parts.length; i++) {
      result[parts[i].name] += 1;
    }
    return result;
  }

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function sortedExpenses() {
    return expenses.slice().sort(function (a, b) {
      if (a.date !== b.date) {
        return a.date < b.date ? 1 : -1;
      }
      return a.createdAt < b.createdAt ? 1 : -1;
    });
  }

  function renderList() {
    list.innerHTML = "";
    sortedExpenses().forEach(function (item) {
      var li = document.createElement("li");
      li.className = "expense";
      li.dataset.id = item.id;

      var date = document.createElement("span");
      date.className = "expense-date";
      date.textContent = formatDate(item.date);

      var info = document.createElement("span");
      var category = document.createElement("span");
      category.className = "expense-category";
      category.textContent = item.category;
      info.appendChild(category);
      if (item.note) {
        var note = document.createElement("span");
        note.className = "expense-note";
        note.textContent = item.note;
        info.appendChild(note);
      }

      var amount = document.createElement("span");
      amount.className = "money";
      amount.textContent = formatMoney(item.amount);

      li.appendChild(date);
      li.appendChild(info);
      li.appendChild(amount);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "delete";
      del.textContent = "Удалить";
      del.setAttribute("aria-label", "Удалить расход: " + item.category + ", " + formatMoney(item.amount) + ", " + formatDate(item.date));
      li.appendChild(del);

      list.appendChild(li);
    });
    emptyNote.hidden = expenses.length > 0;
  }

  function renderTotals() {
    var sums = {};
    var all = 0;
    expenses.forEach(function (item) {
      sums[item.category] = (sums[item.category] || 0) + item.amount;
      all += item.amount;
    });
    var rows = CATEGORIES.filter(function (name) {
      return sums[name] > 0;
    }).sort(function (a, b) {
      if (sums[b] !== sums[a]) {
        return sums[b] - sums[a];
      }
      return CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b);
    });

    var shares = percentShares(sums, all);
    totalsBody.innerHTML = "";
    rows.forEach(function (name) {
      var tr = document.createElement("tr");
      var cat = document.createElement("td");
      cat.textContent = name;
      var share = document.createElement("td");
      share.textContent = shares[name] + "%";
      var sum = document.createElement("td");
      sum.className = "money";
      sum.textContent = formatMoney(sums[name]);
      tr.appendChild(cat);
      tr.appendChild(share);
      tr.appendChild(sum);
      totalsBody.appendChild(tr);
    });
    totalsAll.textContent = formatMoney(all);
    totalsTable.hidden = rows.length === 0;
    totalsEmpty.hidden = rows.length > 0;
  }

  /* ---------- Бюджет на месяц (specs/004) ---------- */

  var BUDGET_KEY = "uchet-budget-v1";
  var budgetBody = document.getElementById("budget-body");
  var budgetMonth = document.getElementById("budget-month");
  var budgetTotalInput = document.getElementById("budget-total");
  var budgetTotalError = document.getElementById("budget-total-error");
  var budgetTotalSpent = document.getElementById("budget-total-spent");
  var budgetTotalRest = document.getElementById("budget-total-rest");
  var budgetTotalRow = document.getElementById("budget-total-row");
  var budget = loadBudget();
  var budgetRows = {};

  function loadBudget() {
    var empty = { limits: {}, total: null };
    try {
      var raw = localStorage.getItem(BUDGET_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== "object") {
        return empty;
      }
      var limits = {};
      CATEGORIES.forEach(function (name) {
        var value = data.limits ? parseAmount(String(data.limits[name])) : null;
        if (value !== null) {
          limits[name] = value;
        }
      });
      var total = data.total == null ? null : parseAmount(String(data.total));
      return { limits: limits, total: total };
    } catch (error) {
      return empty;
    }
  }

  function saveBudget() {
    try {
      localStorage.setItem(BUDGET_KEY, JSON.stringify(budget));
    } catch (error) {
      /* Хранилище недоступно — лимиты действуют до закрытия страницы. */
    }
  }

  function formatLimitValue(value) {
    return value == null ? "" : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  /* Пусто → {ok: true, value: null}; верное число → {ok: true, value}; иначе → {ok: false}. */
  function readLimit(input) {
    var text = input.value.trim();
    if (text === "") {
      return { ok: true, value: null };
    }
    var value = parseAmount(text);
    return value === null ? { ok: false } : { ok: true, value: value };
  }

  function setLimitError(input, errorEl, hasError) {
    input.setAttribute("aria-invalid", hasError ? "true" : "false");
    errorEl.textContent = hasError ? "Целое число больше нуля или пусто" : "";
  }

  function currentMonthValue() {
    return todayValue().slice(0, 7);
  }

  function spentInMonth(month) {
    var sums = { all: 0 };
    expenses.forEach(function (item) {
      if (item.date.slice(0, 7) === month) {
        sums[item.category] = (sums[item.category] || 0) + item.amount;
        sums.all += item.amount;
      }
    });
    return sums;
  }

  function showRest(cell, row, limit, spent) {
    cell.classList.remove("is-over");
    row.classList.remove("is-over");
    if (limit == null) {
      cell.textContent = "—";
      return;
    }
    var rest = limit - spent;
    if (rest < 0) {
      cell.textContent = "Перерасход " + formatMoney(-rest);
      cell.classList.add("is-over");
      row.classList.add("is-over");
      return;
    }
    cell.textContent = formatMoney(rest);
  }

  function buildBudgetRows() {
    budgetBody.innerHTML = "";
    CATEGORIES.forEach(function (name, index) {
      var tr = document.createElement("tr");
      var errorId = "limit-error-" + index;

      var th = document.createElement("th");
      th.scope = "row";
      th.textContent = name;

      var limitCell = document.createElement("td");
      limitCell.setAttribute("data-label", "Лимит, ₸");
      var input = document.createElement("input");
      input.type = "text";
      input.className = "limit-input";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.placeholder = "Без лимита";
      input.setAttribute("aria-label", "Лимит на месяц: " + name);
      input.setAttribute("aria-describedby", errorId);
      input.value = formatLimitValue(budget.limits[name]);
      var error = document.createElement("span");
      error.className = "field-error";
      error.id = errorId;
      error.setAttribute("role", "alert");
      limitCell.appendChild(input);
      limitCell.appendChild(error);

      tr.appendChild(th);
      tr.appendChild(limitCell);

      var spentCell = document.createElement("td");
      spentCell.className = "money";
      spentCell.setAttribute("data-label", "Потрачено");
      var restCell = document.createElement("td");
      restCell.className = "money budget-rest";
      restCell.setAttribute("data-label", "Остаток");
      tr.appendChild(spentCell);
      tr.appendChild(restCell);
      budgetBody.appendChild(tr);

      input.addEventListener("input", function () {
        var result = readLimit(input);
        setLimitError(input, error, !result.ok);
        if (!result.ok) {
          return;
        }
        if (result.value === null) {
          delete budget.limits[name];
        } else {
          budget.limits[name] = result.value;
        }
        saveBudget();
        renderBudget();
      });

      budgetRows[name] = {
        row: tr,
        spent: spentCell,
        rest: restCell,
        input: input
      };
    });
  }

  function renderBudget() {
    var month = /^\d{4}-\d{2}$/.test(budgetMonth.value) ? budgetMonth.value : currentMonthValue();
    var spent = spentInMonth(month);
    CATEGORIES.forEach(function (name) {
      var refs = budgetRows[name];
      var value = spent[name] || 0;
      refs.spent.textContent = formatMoney(value);
      showRest(refs.rest, refs.row, budget.limits[name], value);
    });
    budgetTotalSpent.textContent = formatMoney(spent.all);
    showRest(budgetTotalRest, budgetTotalRow, budget.total, spent.all);
  }

  budgetMonth.value = currentMonthValue();
  budgetMonth.addEventListener("change", function () {
    if (!/^\d{4}-\d{2}$/.test(budgetMonth.value)) {
      budgetMonth.value = currentMonthValue();
    }
    renderBudget();
  });

  budgetTotalInput.value = formatLimitValue(budget.total);
  budgetTotalInput.addEventListener("input", function () {
    var result = readLimit(budgetTotalInput);
    setLimitError(budgetTotalInput, budgetTotalError, !result.ok);
    if (!result.ok) {
      return;
    }
    budget.total = result.value;
    saveBudget();
    renderBudget();
  });

  buildBudgetRows();

  /* ---------- Отчёт за месяц (specs/006) ---------- */

  var MONTH_NAMES = ["январь", "февраль", "март", "апрель", "май", "июнь",
    "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
  var reportMonth = document.getElementById("report-month");
  var reportTotal = document.getElementById("report-total");
  var reportTopBlock = document.getElementById("report-top-block");
  var reportTop = document.getElementById("report-top");
  var reportCompareBlock = document.getElementById("report-compare-block");
  var reportCompare = document.getElementById("report-compare");
  var reportActions = document.getElementById("report-actions");
  var copyReportButton = document.getElementById("copy-report");
  var copyStatus = document.getElementById("copy-status");
  var copyFallback = document.getElementById("copy-fallback");
  var copyText = document.getElementById("copy-text");
  var copyStatusTimer = null;
  var lastReport = null;

  function monthLabel(month) {
    var parts = month.split("-");
    return MONTH_NAMES[Number(parts[1]) - 1] + " " + parts[0];
  }

  function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /* 1 расход, 2 расхода, 5 расходов, 11 расходов, 21 расход. */
  function expensesWord(count) {
    var mod10 = count % 10;
    var mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) {
      return "расход";
    }
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return "расхода";
    }
    return "расходов";
  }

  function monthStats(month) {
    var stats = { total: 0, count: 0, byCategory: {} };
    expenses.forEach(function (item) {
      if (item.date.slice(0, 7) === month) {
        stats.total += item.amount;
        stats.count += 1;
        stats.byCategory[item.category] = (stats.byCategory[item.category] || 0) + item.amount;
      }
    });
    return stats;
  }

  function previousMonth(month) {
    var parts = month.split("-");
    var year = Number(parts[0]);
    var m = Number(parts[1]) - 1;
    if (m === 0) {
      m = 12;
      year -= 1;
    }
    return year + "-" + String(m).padStart(2, "0");
  }

  /* Текст сравнения или null, если в прошлом месяце расходов не было. */
  function compareText(current, previous, prevMonth) {
    if (previous.total === 0) {
      return null;
    }
    var diff = current.total - previous.total;
    var percent = Math.round(Math.abs(diff) / previous.total * 100);
    var head = capitalize(monthLabel(prevMonth)) + ": " + formatMoney(previous.total) + " → ";
    if (diff > 0) {
      return head + "больше на " + formatMoney(diff) + " (+" + percent + "%)";
    }
    if (diff < 0) {
      return head + "меньше на " + formatMoney(-diff) + " (−" + percent + "%)";
    }
    return head + "столько же";
  }

  function topCategories(stats) {
    var shares = percentShares(stats.byCategory, stats.total);
    return CATEGORIES.filter(function (name) {
      return stats.byCategory[name] > 0;
    }).sort(function (a, b) {
      if (stats.byCategory[b] !== stats.byCategory[a]) {
        return stats.byCategory[b] - stats.byCategory[a];
      }
      return CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b);
    }).slice(0, 3).map(function (name) {
      return {
        name: name,
        amount: stats.byCategory[name],
        share: shares[name]
      };
    });
  }

  function currentReportMonth() {
    return /^\d{4}-\d{2}$/.test(reportMonth.value) ? reportMonth.value : todayValue().slice(0, 7);
  }

  function renderReport() {
    var month = currentReportMonth();
    var stats = monthStats(month);
    var empty = stats.count === 0;

    reportTotal.textContent = empty
      ? "В этом месяце расходов нет."
      : "Всего: " + formatMoney(stats.total) + " (" + stats.count + " " + expensesWord(stats.count) + ")";

    var top = empty ? [] : topCategories(stats);
    reportTop.innerHTML = "";
    top.forEach(function (item) {
      var li = document.createElement("li");
      var name = document.createElement("span");
      name.textContent = item.name;
      var value = document.createElement("span");
      value.className = "money";
      value.textContent = formatMoney(item.amount) + " (" + item.share + "%)";
      li.appendChild(name);
      li.appendChild(value);
      reportTop.appendChild(li);
    });
    reportTopBlock.hidden = empty;

    var prevMonth = previousMonth(month);
    var comparison = empty ? null : compareText(stats, monthStats(prevMonth), prevMonth);
    reportCompare.textContent = comparison || "В прошлом месяце расходов нет — сравнить не с чем.";
    reportCompareBlock.hidden = empty;

    reportActions.hidden = empty;
    if (empty) {
      copyFallback.hidden = true;
    }
    lastReport = empty ? null : { month: month, stats: stats, top: top, comparison: comparison };
  }

  function buildReportText() {
    if (!lastReport) {
      return "";
    }
    var lines = [
      "Отчёт за " + monthLabel(lastReport.month),
      "Всего: " + formatMoney(lastReport.stats.total) + " (" + lastReport.stats.count + " " + expensesWord(lastReport.stats.count) + ")",
      "Больше всего:"
    ];
    lastReport.top.forEach(function (item, index) {
      lines.push((index + 1) + ". " + item.name + " — " + formatMoney(item.amount) + " (" + item.share + "%)");
    });
    lines.push(lastReport.comparison || "В прошлом месяце расходов нет — сравнить не с чем.");
    return lines.join("\n");
  }

  function showCopyStatus(text) {
    copyStatus.textContent = text;
    if (copyStatusTimer) {
      clearTimeout(copyStatusTimer);
    }
    if (text) {
      copyStatusTimer = setTimeout(function () {
        copyStatus.textContent = "";
      }, 3000);
    }
  }

  function copyWithTextarea(text) {
    var helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      ok = false;
    }
    document.body.removeChild(helper);
    return ok;
  }

  function showCopyFallback(text) {
    copyText.value = text;
    copyFallback.hidden = false;
    copyText.focus();
    copyText.select();
    showCopyStatus("");
  }

  copyReportButton.addEventListener("click", function () {
    var text = buildReportText();
    if (!text) {
      return;
    }
    copyFallback.hidden = true;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showCopyStatus("Скопировано ✓");
      }, function () {
        if (copyWithTextarea(text)) {
          showCopyStatus("Скопировано ✓");
        } else {
          showCopyFallback(text);
        }
      });
      return;
    }
    if (copyWithTextarea(text)) {
      showCopyStatus("Скопировано ✓");
    } else {
      showCopyFallback(text);
    }
  });

  reportMonth.value = todayValue().slice(0, 7);
  reportMonth.addEventListener("change", function () {
    if (!/^\d{4}-\d{2}$/.test(reportMonth.value)) {
      reportMonth.value = todayValue().slice(0, 7);
    }
    renderReport();
  });

  function render() {
    renderList();
    renderTotals();
    renderBudget();
    renderReport();
  }

  function showAmountError(text) {
    amountError.textContent = text;
    amountInput.setAttribute("aria-invalid", text ? "true" : "false");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var amount = parseAmount(amountInput.value);
    if (amount === null && amountInput.value.trim() === "" && Date.now() - lastAddedAt < 1000) {
      return; /* Второй щелчок двойного клика: расход уже добавлен, ошибку не показываем. */
    }
    var dateMessage = "";
    if (!isValidDate(dateInput.value)) {
      dateMessage = "Укажите дату расхода";
    } else if (dateInput.value > todayValue()) {
      dateMessage = "Дата не может быть в будущем";
    }
    var hasDateError = dateMessage !== "";
    var amountMessage = "";
    if (amount === null) {
      var digits = amountInput.value.replace(/[\s\u00a0]/g, "");
      if (/^\d+$/.test(digits) && Number(digits) > MAX_AMOUNT) {
        amountMessage = "Слишком большая сумма: не больше 100 000 000 ₸";
      } else {
        amountMessage = "Введите сумму целым числом больше 0, например 4 500";
      }
    }
    var noteMessage = "";
    if (noteInput.value !== "" && noteInput.value.trim() === "") {
      noteMessage = "Комментарий не может состоять только из пробелов";
    } else if (noteInput.value.length > 80) {
      noteMessage = "Комментарий не длиннее 80 символов";
    }

    dateError.textContent = dateMessage;
    dateInput.setAttribute("aria-invalid", hasDateError ? "true" : "false");
    showAmountError(amountMessage);
    noteError.textContent = noteMessage;
    noteInput.setAttribute("aria-invalid", noteMessage ? "true" : "false");
    if (hasDateError || amountMessage || noteMessage) {
      (hasDateError ? dateInput : amountMessage ? amountInput : noteInput).focus();
      return;
    }
    var category = CATEGORIES.indexOf(categorySelect.value) !== -1 ? categorySelect.value : "Другое";
    expenses.push({
      id: newId(),
      date: dateInput.value,
      category: category,
      amount: amount,
      note: noteInput.value.trim(),
      createdAt: Date.now()
    });
    saveExpenses();
    lastAddedAt = Date.now();
    render();
    showAmountError("");
    amountInput.value = "";
    noteInput.value = "";
    amountInput.focus();
  });

  dateInput.addEventListener("input", function () {
    if (isValidDate(dateInput.value) && dateInput.value <= todayValue() && dateInput.getAttribute("aria-invalid") === "true") {
      dateError.textContent = "";
      dateInput.setAttribute("aria-invalid", "false");
    }
  });

  amountInput.addEventListener("input", function () {
    if (amountError.textContent) {
      showAmountError("");
    }
  });

  noteInput.addEventListener("input", function () {
    if (noteError.textContent) {
      noteError.textContent = "";
      noteInput.setAttribute("aria-invalid", "false");
    }
  });

  list.addEventListener("click", function (event) {
    var button = event.target.closest("button.delete");
    if (!button) {
      return;
    }
    var li = button.closest("li");
    var id = li ? li.dataset.id : null;
    var item = expenses.filter(function (e) { return e.id === id; })[0];
    if (!item) {
      return;
    }
    var ok = window.confirm("Удалить расход «" + item.category + ", " + formatMoney(item.amount) + "» от " + formatDate(item.date) + "?");
    if (!ok) {
      return;
    }
    expenses = expenses.filter(function (e) { return e.id !== id; });
    saveExpenses();
    render();
    amountInput.focus();
  });

  dateInput.value = todayValue();
  render();
})();
