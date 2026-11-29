(function () {
  var STORAGE_KEY = "uchet-rashodov-v1";
  var CATEGORIES = ["Еда", "Транспорт", "Дом", "Связь", "Развлечения", "Другое"];
  var MAX_AMOUNT = 100000000;

  var form = document.getElementById("expense-form");
  var dateInput = document.getElementById("date");
  var categorySelect = document.getElementById("category");
  var amountInput = document.getElementById("amount");
  var noteInput = document.getElementById("note");
  var formError = document.getElementById("form-error");
  var list = document.getElementById("expense-list");
  var emptyNote = document.getElementById("empty-note");
  var totalsBody = document.getElementById("totals-body");
  var totalsAll = document.getElementById("totals-all");
  var totalsTable = document.getElementById("totals-table");
  var totalsEmpty = document.getElementById("totals-empty");

  var expenses = loadExpenses();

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

    totalsBody.innerHTML = "";
    rows.forEach(function (name) {
      var tr = document.createElement("tr");
      var cat = document.createElement("td");
      cat.textContent = name;
      var share = document.createElement("td");
      share.textContent = Math.round(sums[name] / all * 100) + "%";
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

  function render() {
    renderList();
    renderTotals();
  }

  function showError(text) {
    formError.textContent = text;
    amountInput.setAttribute("aria-invalid", text ? "true" : "false");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var amount = parseAmount(amountInput.value);
    if (amount === null) {
      showError("Введите сумму целым числом больше нуля, например 4 500.");
      amountInput.focus();
      return;
    }
    if (!isValidDate(dateInput.value)) {
      dateInput.value = todayValue();
    }
    var category = CATEGORIES.indexOf(categorySelect.value) !== -1 ? categorySelect.value : "Другое";
    expenses.push({
      id: newId(),
      date: dateInput.value,
      category: category,
      amount: amount,
      note: noteInput.value.trim().slice(0, 80),
      createdAt: Date.now()
    });
    saveExpenses();
    render();
    showError("");
    amountInput.value = "";
    noteInput.value = "";
    amountInput.focus();
  });

  amountInput.addEventListener("input", function () {
    if (formError.textContent) {
      showError("");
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
