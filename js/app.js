(function () {
  const STORAGE_KEY = "trainlyze_task_planner_v1";

  const taskForm = document.getElementById("task-form");
  const taskInput = document.getElementById("task-input");
  const inputError = document.getElementById("input-error");
  const taskList = document.getElementById("task-list");
  const emptyState = document.getElementById("empty-state");
  const filterTabsContainer = document.querySelector(".filter-tabs");
  const clearCompletedBtn = document.getElementById("clear-completed-btn");

  const countAllEl = document.getElementById("count-all");
  const countPendingEl = document.getElementById("count-pending");
  const countCompletedEl = document.getElementById("count-completed");

  let tasks = loadTasks();
  let currentFilter = "all";
  let editingTaskId = null;

  /* --------------------------------------------------------------------------
     State Persistence (localStorage)
     -------------------------------------------------------------------------- */
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  /* --------------------------------------------------------------------------
     Input Validation & Sanitization
     -------------------------------------------------------------------------- */
  function sanitizeText(rawText) {
    // Collapse whitespace, strip angle brackets & control characters, and render only via textContent.
    return rawText
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function showError(message) {
    inputError.textContent = message;
    taskInput.classList.toggle("invalid", Boolean(message));
  }

  /* --------------------------------------------------------------------------
     Rendering & State Sync
     -------------------------------------------------------------------------- */
  function getFilteredTasks() {
    if (currentFilter === "pending") {
      return tasks.filter((t) => !t.completed);
    }
    if (currentFilter === "completed") {
      return tasks.filter((t) => t.completed);
    }
    return tasks;
  }

  function updateCounts() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;

    countAllEl.textContent = String(total);
    countPendingEl.textContent = String(pending);
    countCompletedEl.textContent = String(completed);
    clearCompletedBtn.hidden = completed === 0;
  }

  function createTaskElement(task) {
    const li = document.createElement("li");
    li.className = task.completed ? "task-item is-completed" : "task-item";
    li.dataset.id = task.id;

    const mainDiv = document.createElement("div");
    mainDiv.className = "task-main";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Mark "${task.text}" as ${task.completed ? "pending" : "completed"}`);
    checkbox.dataset.action = "toggle";

    mainDiv.appendChild(checkbox);

    if (editingTaskId === task.id) {
      const editInput = document.createElement("input");
      editInput.type = "text";
      editInput.className = "edit-input";
      editInput.value = task.text;
      editInput.maxLength = 140;
      editInput.setAttribute("aria-label", "Edit task text");
      mainDiv.appendChild(editInput);
    } else {
      const span = document.createElement("span");
      span.className = "task-text";
      span.textContent = task.text;
      mainDiv.appendChild(span);
    }

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "task-actions";

    if (editingTaskId === task.id) {
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-sm btn-primary";
      saveBtn.textContent = "Save";
      saveBtn.dataset.action = "save-edit";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn btn-sm btn-ghost";
      cancelBtn.textContent = "Cancel";
      cancelBtn.dataset.action = "cancel-edit";

      actionsDiv.append(saveBtn, cancelBtn);
    } else {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-sm btn-ghost";
      editBtn.textContent = "Edit";
      editBtn.dataset.action = "edit";

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-sm btn-danger";
      deleteBtn.textContent = "Delete";
      deleteBtn.dataset.action = "delete";

      actionsDiv.append(editBtn, deleteBtn);
    }

    li.append(mainDiv, actionsDiv);
    return li;
  }

  function render() {
    updateCounts();

    const visibleTasks = getFilteredTasks();
    taskList.replaceChildren(...visibleTasks.map(createTaskElement));
    emptyState.hidden = visibleTasks.length > 0;

    if (editingTaskId) {
      const activeEditInput = taskList.querySelector(".edit-input");
      if (activeEditInput) {
        activeEditInput.focus();
        activeEditInput.setSelectionRange(activeEditInput.value.length, activeEditInput.value.length);
      }
    }
  }

  /* --------------------------------------------------------------------------
     CRUD Operations
     -------------------------------------------------------------------------- */
  function addTask(rawText) {
    const cleanText = sanitizeText(rawText);
    if (!cleanText) {
      showError("Please enter a valid task (empty or symbol-only tasks are not allowed).");
      return;
    }

    showError("");
    tasks.unshift({
      id: typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()) + Math.random().toString(16).slice(2),
      text: cleanText,
      completed: false,
      createdAt: Date.now()
    });
    saveTasks();
    taskInput.value = "";
    render();
  }

  function toggleTask(id) {
    tasks = tasks.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    );
    saveTasks();
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    if (editingTaskId === id) {
      editingTaskId = null;
    }
    saveTasks();
    render();
  }

  function saveInlineEdit(id, rawNewText) {
    const cleanText = sanitizeText(rawNewText);
    if (!cleanText) {
      showError("Task description cannot be empty.");
      return;
    }
    showError("");
    tasks = tasks.map((task) =>
      task.id === id ? { ...task, text: cleanText } : task
    );
    editingTaskId = null;
    saveTasks();
    render();
  }

  /* --------------------------------------------------------------------------
     Event Listeners (Including Event Delegation)
     -------------------------------------------------------------------------- */
  taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addTask(taskInput.value);
  });

  taskInput.addEventListener("input", () => {
    if (taskInput.classList.contains("invalid")) {
      showError("");
    }
  });

  // Event delegation for task list actions
  taskList.addEventListener("click", (event) => {
    const actionTarget = event.target.closest("[data-action]");
    if (!actionTarget) return;

    const item = actionTarget.closest(".task-item");
    if (!item) return;

    const id = item.dataset.id;
    const action = actionTarget.dataset.action;

    if (action === "toggle") {
      toggleTask(id);
    } else if (action === "delete") {
      deleteTask(id);
    } else if (action === "edit") {
      editingTaskId = id;
      render();
    } else if (action === "cancel-edit") {
      editingTaskId = null;
      showError("");
      render();
    } else if (action === "save-edit") {
      const editInput = item.querySelector(".edit-input");
      if (editInput) {
        saveInlineEdit(id, editInput.value);
      }
    }
  });

  // Keyboard shortcuts while editing inline
  taskList.addEventListener("keydown", (event) => {
    if (!event.target.classList.contains("edit-input")) return;
    const item = event.target.closest(".task-item");
    if (!item) return;

    if (event.key === "Enter") {
      event.preventDefault();
      saveInlineEdit(item.dataset.id, event.target.value);
    } else if (event.key === "Escape") {
      editingTaskId = null;
      showError("");
      render();
    }
  });

  // Event delegation for filter badges
  filterTabsContainer.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-filter]");
    if (!tab) return;

    currentFilter = tab.dataset.filter;
    editingTaskId = null;

    filterTabsContainer.querySelectorAll(".filter-tab").forEach((btn) => {
      const isSelected = btn === tab;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });

    render();
  });

  clearCompletedBtn.addEventListener("click", () => {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    render();
  });

  render();
})();
