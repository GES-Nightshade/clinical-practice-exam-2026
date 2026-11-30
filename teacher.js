(() => {
  "use strict";

  const config = window.__EXAM_SUPABASE__ || {};
  const sessionKey = "cpm_teacher_session_v1";
  const state = {
    session: null,
    records: [],
    filter: "",
    status: "all",
  };

  const elements = {
    loginView: document.querySelector("#login-view"),
    dashboardView: document.querySelector("#dashboard-view"),
    loginForm: document.querySelector("#login-form"),
    email: document.querySelector("#teacher-email"),
    password: document.querySelector("#teacher-password"),
    loginButton: document.querySelector("#login-button"),
    signupButton: document.querySelector("#signup-button"),
    loginMessage: document.querySelector("#login-message"),
    sessionBadge: document.querySelector("#session-badge"),
    lastUpdated: document.querySelector("#last-updated"),
    refreshButton: document.querySelector("#refresh-button"),
    exportButton: document.querySelector("#export-button"),
    logoutButton: document.querySelector("#logout-button"),
    searchInput: document.querySelector("#search-input"),
    statusFilter: document.querySelector("#status-filter"),
    resultsBody: document.querySelector("#results-body"),
    emptyState: document.querySelector("#empty-state"),
    statCount: document.querySelector("#stat-count"),
    statAverage: document.querySelector("#stat-average"),
    statHighest: document.querySelector("#stat-highest"),
    statInvalidated: document.querySelector("#stat-invalidated"),
    toast: document.querySelector("#teacher-toast"),
  };

  init();

  async function init() {
    bindEvents();
    if (!configured()) {
      showLoginMessage("Supabase 尚未配置，请先填写 supabase-config.js。");
      elements.loginButton.disabled = true;
      return;
    }

    state.session = readSession();
    if (state.session?.access_token) {
      const valid = await ensureFreshSession();
      if (valid) {
        showDashboard();
        await loadRecords();
        return;
      }
    }
    showLogin();
  }

  function bindEvents() {
    elements.loginForm.addEventListener("submit", handleLogin);
    elements.signupButton.addEventListener("click", handleSignup);
    elements.refreshButton.addEventListener("click", loadRecords);
    elements.exportButton.addEventListener("click", exportCsv);
    elements.logoutButton.addEventListener("click", logout);
    elements.searchInput.addEventListener("input", () => {
      state.filter = elements.searchInput.value.trim().toLowerCase();
      renderTable();
    });
    elements.statusFilter.addEventListener("change", () => {
      state.status = elements.statusFilter.value;
      renderTable();
    });
  }

  function configured() {
    return Boolean(config.url && config.anonKey);
  }

  async function handleLogin(event) {
    event.preventDefault();
    showLoginMessage("");
    elements.loginButton.disabled = true;
    elements.loginButton.textContent = "正在登录…";

    try {
      const response = await fetch(
        `${baseUrl()}/auth/v1/token?grant_type=password`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: elements.email.value.trim(),
            password: elements.password.value,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.msg || data.error_description || "邮箱或密码不正确");
      }

      state.session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
        email: data.user?.email || elements.email.value.trim(),
      };
      sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
      elements.password.value = "";
      showDashboard();
      await loadRecords();
    } catch (error) {
      showLoginMessage(error.message || "登录失败");
    } finally {
      elements.loginButton.disabled = false;
      elements.loginButton.textContent = "登录后台";
    }
  }

  async function handleSignup() {
    showLoginMessage("");
    const email = elements.email.value.trim();
    const password = elements.password.value;
    if (!email || password.length < 6) {
      showLoginMessage("请先填写邮箱和至少 6 位密码。");
      return;
    }

    elements.signupButton.disabled = true;
    elements.signupButton.textContent = "正在创建…";
    try {
      const response = await fetch(`${baseUrl()}/auth/v1/signup`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.msg || data.error_description || "创建账号失败");
      }

      if (data.access_token) {
        state.session = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
          email: data.user?.email || email,
        };
        sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
        elements.password.value = "";
        showDashboard();
        await loadRecords();
      } else {
        showLoginMessage("账号已创建。请先点击邮件里的确认链接，再回来登录。");
      }
    } catch (error) {
      showLoginMessage(error.message || "创建账号失败");
    } finally {
      elements.signupButton.disabled = false;
      elements.signupButton.textContent = "首次使用：创建教师账号";
    }
  }

  async function ensureFreshSession() {
    if (!state.session) return false;
    if (state.session.expires_at > Date.now() + 30_000) return true;
    if (!state.session.refresh_token) return false;

    try {
      const response = await fetch(
        `${baseUrl()}/auth/v1/token?grant_type=refresh_token`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh_token: state.session.refresh_token }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error("session expired");
      state.session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
        email: data.user?.email || state.session.email,
      };
      sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
      return true;
    } catch (error) {
      clearSession();
      return false;
    }
  }

  async function loadRecords() {
    if (!(await ensureFreshSession())) {
      showLogin();
      showLoginMessage("登录已过期，请重新登录。");
      return;
    }

    elements.refreshButton.disabled = true;
    elements.refreshButton.textContent = "刷新中…";
    try {
      const fields = [
        "id",
        "attempt_id",
        "name",
        "student_id",
        "college",
        "score",
        "correct_count",
        "status",
        "submit_reason",
        "started_at",
        "completed_at",
      ].join(",");
      const response = await fetch(
        `${baseUrl()}/rest/v1/exam_attempts?select=${fields}&order=completed_at.desc`,
        { headers: authHeaders() }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || data.hint || `HTTP ${response.status}`);
      }
      state.records = Array.isArray(data) ? data : [];
      renderDashboard();
      elements.lastUpdated.textContent = `最后更新：${formatDateTime(new Date().toISOString())}`;
    } catch (error) {
      if (String(error.message).includes("JWT")) {
        clearSession();
        showLogin();
      }
      showToast(`读取失败：${error.message}`);
    } finally {
      elements.refreshButton.disabled = false;
      elements.refreshButton.textContent = "刷新";
    }
  }

  function showDashboard() {
    elements.loginView.hidden = true;
    elements.dashboardView.hidden = false;
    elements.sessionBadge.textContent = state.session?.email || "教师账号";
  }

  function showLogin() {
    elements.loginView.hidden = false;
    elements.dashboardView.hidden = true;
    elements.sessionBadge.textContent = "未登录";
  }

  function renderDashboard() {
    const completed = state.records.filter((record) => record.status === "completed");
    const invalidated = state.records.filter((record) => record.status === "invalidated");
    const scores = state.records.map((record) => Number(record.score) || 0);

    elements.statCount.textContent = String(state.records.length);
    elements.statAverage.textContent = scores.length
      ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1)
      : "—";
    elements.statHighest.textContent = scores.length ? String(Math.max(...scores)) : "—";
    elements.statInvalidated.textContent = String(invalidated.length);
    renderTable();
  }

  function filteredRecords() {
    return state.records.filter((record) => {
      const statusMatch = state.status === "all" || record.status === state.status;
      const text = [record.name, record.student_id, record.college]
        .join(" ")
        .toLowerCase();
      return statusMatch && (!state.filter || text.includes(state.filter));
    });
  }

  function renderTable() {
    const records = filteredRecords();
    elements.resultsBody.replaceChildren();
    elements.emptyState.hidden = records.length > 0;

    for (const record of records) {
      const row = document.createElement("tr");

      row.append(
        cell(record.name),
        cell(record.student_id),
        cell(record.college),
        cell(formatScore(record.score), "score-cell"),
        cell(`${record.correct_count} / 30`)
      );

      const statusCell = document.createElement("td");
      const status = document.createElement("span");
      status.className = "status-pill";
      if (record.status === "invalidated") status.classList.add("is-invalid");
      status.textContent = record.status === "invalidated" ? "问卷作废" : "正常提交";
      status.title = record.submit_reason || "";
      statusCell.append(status);
      row.append(statusCell, cell(formatDateTime(record.completed_at)));

      const actionCell = document.createElement("td");
      const resetButton = document.createElement("button");
      resetButton.className = "reset-button";
      resetButton.type = "button";
      resetButton.textContent = "允许重考";
      resetButton.addEventListener("click", () => resetRecord(record));
      actionCell.append(resetButton);
      row.append(actionCell);
      elements.resultsBody.append(row);
    }
  }

  function cell(text, className = "") {
    const element = document.createElement("td");
    element.textContent = text || "—";
    if (className) element.className = className;
    return element;
  }

  async function resetRecord(record) {
    const confirmed = window.confirm(
      `确认删除 ${record.name}（${record.student_id}）的考试记录，并允许其重新考试吗？`
    );
    if (!confirmed) return;

    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/exam_attempts?id=eq.${encodeURIComponent(record.id)}`,
        { method: "DELETE", headers: authHeaders() }
      );
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      showToast("记录已删除，该学号可以重新考试");
      await loadRecords();
    } catch (error) {
      showToast(`删除失败：${error.message}`);
    }
  }

  function exportCsv() {
    const records = filteredRecords();
    const rows = [
      ["姓名", "学号", "学院", "得分", "答对题数", "状态", "作废原因", "开始时间", "提交时间", "考试编号"],
      ...records.map((record) => [
        record.name,
        record.student_id,
        record.college,
        formatScore(record.score),
        `${record.correct_count}/30`,
        record.status === "invalidated" ? "问卷作废" : "正常提交",
        record.submit_reason || "",
        formatDateTime(record.started_at),
        formatDateTime(record.completed_at),
        record.attempt_id,
      ]),
    ];
    const csv = `\uFEFF${rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `临床实践方法学成绩-${formatFileDate(new Date())}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${records.length} 条成绩`);
  }

  function logout() {
    clearSession();
    showLogin();
    showLoginMessage("");
  }

  function clearSession() {
    state.session = null;
    sessionStorage.removeItem(sessionKey);
  }

  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(sessionKey) || "null");
    } catch (error) {
      return null;
    }
  }

  function authHeaders() {
    return {
      apikey: config.anonKey,
      Authorization: `Bearer ${state.session.access_token}`,
      "Content-Type": "application/json",
    };
  }

  function baseUrl() {
    return String(config.url).replace(/\/+$/, "");
  }

  function showLoginMessage(message) {
    elements.loginMessage.textContent = message;
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(
      () => elements.toast.classList.remove("is-visible"),
      2800
    );
  }

  function formatScore(value) {
    const number = Number(value);
    return Number.isInteger(number) ? String(number) : number.toFixed(1);
  }

  function formatDateTime(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(value));
  }

  function formatFileDate(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("");
  }
})();
