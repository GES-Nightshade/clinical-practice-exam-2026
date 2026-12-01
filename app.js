(() => {
  "use strict";

  const CONFIG = Object.freeze({
    version: 1,
    bankUrl: window.__EXAM_BANK_URL__ || "./bank.enc.json",
    questionCount: 30,
    durationMs: 25 * 60 * 1000,
    storageKey: "cpm_exam_attempt_v1",
    deviceKey: "cpm_exam_device_v1",
    lockKey: "cpm_exam_active_tab_v1",
    tabKey: "cpm_exam_tab_id_v1",
    dbName: "cpm_exam_guard_v1",
    guardDelayMs: 900,
    lockTtlMs: 8000,
  });

  const STATUS_PRIORITY = Object.freeze({
    active: 1,
    completed: 2,
    invalidated: 3,
  });

  const elements = {
    introView: document.querySelector("#intro-view"),
    examView: document.querySelector("#exam-view"),
    resultView: document.querySelector("#result-view"),
    lockedView: document.querySelector("#locked-view"),
    lockedTitle: document.querySelector("#locked-view h1"),
    lockedMessage: document.querySelector("#locked-view p:last-child"),
    entryForm: document.querySelector("#entry-form"),
    entryTitle: document.querySelector("#entry-title"),
    identityFields: document.querySelector("#identity-fields"),
    consentRow: document.querySelector("#consent-row"),
    consent: document.querySelector("#consent"),
    studentName: document.querySelector("#student-name"),
    studentId: document.querySelector("#student-id"),
    college: document.querySelector("#college"),
    enterButton: document.querySelector("#enter-button"),
    formMessage: document.querySelector("#form-message"),
    resumeNotice: document.querySelector("#resume-notice"),
    headerStatus: document.querySelector("#header-status"),
    loadingOverlay: document.querySelector("#loading-overlay"),
    answeredCount: document.querySelector("#answered-count"),
    timerMetric: document.querySelector("#timer-metric"),
    timer: document.querySelector("#timer"),
    questionNumber: document.querySelector("#question-number"),
    questionTitle: document.querySelector("#question-title"),
    options: document.querySelector("#options"),
    previousButton: document.querySelector("#previous-button"),
    nextButton: document.querySelector("#next-button"),
    questionNav: document.querySelector("#question-nav"),
    progressPercent: document.querySelector("#progress-percent"),
    progressBar: document.querySelector("#progress-bar"),
    submitButton: document.querySelector("#submit-button"),
    submitDialog: document.querySelector("#submit-dialog"),
    switchWarningDialog: document.querySelector("#switch-warning-dialog"),
    switchWarningConfirm: document.querySelector("#switch-warning-confirm"),
    dialogMessage: document.querySelector("#dialog-message"),
    cancelSubmitButton: document.querySelector("#cancel-submit-button"),
    confirmSubmitButton: document.querySelector("#confirm-submit-button"),
    resultCard: document.querySelector("#result-card"),
    resultIcon: document.querySelector("#result-icon"),
    resultKicker: document.querySelector("#result-kicker"),
    resultTitle: document.querySelector("#result-title"),
    resultMessage: document.querySelector("#result-message"),
    scorePanel: document.querySelector("#score-panel"),
    scoreValue: document.querySelector("#score-value"),
    receipt: document.querySelector("#receipt"),
    copyReceiptButton: document.querySelector("#copy-receipt-button"),
    copyStatus: document.querySelector("#copy-status"),
    cloudStatus: document.querySelector("#cloud-status"),
    cloudStatusText: document.querySelector("#cloud-status-text"),
    retryUploadButton: document.querySelector("#retry-upload-button"),
    retakePanel: document.querySelector("#retake-panel"),
    retakeMessage: document.querySelector("#retake-message"),
    retakeCheckButton: document.querySelector("#retake-check-button"),
    toast: document.querySelector("#toast"),
  };

  const state = {
    attempt: null,
    questions: [],
    questionMap: new Map(),
    currentIndex: 0,
    timerInterval: null,
    lockInterval: null,
    saveTimer: null,
    guardArmedAt: 0,
    submitting: false,
    encryptedPayload: window.__EXAM_ENCRYPTED_BANK__ || null,
    dbPromise: null,
    tabId: getOrCreateTabId(),
    toastTimer: null,
    retakeAllowed: false,
    retakeChecking: false,
    screenSwitchCycleOpen: false,
  };

  init();

  async function init() {
    bindEvents();
    state.attempt = await readStoredAttempt();

    if (state.attempt?.status === "completed" || state.attempt?.status === "invalidated") {
      renderResult(state.attempt);
      maybeRetryCloudUpload(state.attempt);
      return;
    }

    if (state.attempt?.status === "active") {
      const liveTab = readActiveTabLock();
      if (liveTab && liveTab.tabId !== state.tabId && Date.now() - liveTab.updatedAt < CONFIG.lockTtlMs) {
        showTabConflict();
        return;
      }

      elements.resumeNotice.hidden = false;
      elements.entryTitle.textContent = "继续考试";
      elements.identityFields.hidden = true;
      elements.consentRow.hidden = true;
      elements.enterButton.querySelector("span").textContent = "定位并继续";
      elements.enterButton.focus();
      return;
    }

    elements.studentName.focus();
  }

  function bindEvents() {
    elements.entryForm.addEventListener("submit", handleEntrySubmit);
    elements.previousButton.addEventListener("click", () => moveQuestion(-1));
    elements.nextButton.addEventListener("click", () => moveQuestion(1));
    elements.submitButton.addEventListener("click", openSubmitDialog);
    elements.cancelSubmitButton.addEventListener("click", closeSubmitDialog);
    elements.switchWarningConfirm.addEventListener("click", () => {
      elements.switchWarningDialog.hidden = true;
    });
    elements.confirmSubmitButton.addEventListener("click", () => {
      closeSubmitDialog();
      submitAttempt("manual");
    });
    elements.copyReceiptButton.addEventListener("click", copyReceipt);
    elements.retryUploadButton.addEventListener("click", () => {
      if (state.attempt) uploadAttempt(state.attempt);
    });
    elements.retakeCheckButton.addEventListener("click", handleRetakeButton);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        state.screenSwitchCycleOpen = false;
      }
      if (
        document.hidden &&
        isExamActive() &&
        Date.now() >= state.guardArmedAt
      ) {
        handleScreenSwitch("页面或应用切换");
      }
    });

    window.addEventListener("blur", () => {
      if (isExamActive() && Date.now() >= state.guardArmedAt) {
        handleScreenSwitch("窗口失焦或应用切换");
      }
    });

    window.addEventListener("focus", () => {
      state.screenSwitchCycleOpen = false;
    });

    window.addEventListener("beforeunload", (event) => {
      if (!isExamActive()) return;
      event.preventDefault();
      event.returnValue = "";
    });

    window.addEventListener("pagehide", () => {
      if (state.attempt?.status === "active") stopTabHeartbeat();
    });

    window.addEventListener("online", () => {
      if (state.attempt?.cloudStatus === "failed") uploadAttempt(state.attempt);
    });

    window.addEventListener("keydown", (event) => {
      if (!isExamActive() || !elements.submitDialog.hidden) return;
      if (event.key === "ArrowLeft") moveQuestion(-1);
      if (event.key === "ArrowRight") moveQuestion(1);
    });

    document.addEventListener("contextmenu", (event) => {
      if (isExamActive()) event.preventDefault();
    });

    document.addEventListener("copy", (event) => {
      if (isExamActive()) event.preventDefault();
    });
  }

  async function handleEntrySubmit(event) {
    event.preventDefault();
    clearMessage();

    const isResume = state.attempt?.status === "active";
    let identity = null;

    if (!isResume) {
      identity = readIdentity();
      if (!identity) return;
    }
    const studentId = isResume ? state.attempt.studentId : identity.studentId;

    setEntryLoading(true);

    try {
      const gate = await checkExamGate(studentId);
      if (!gate.ok) {
        showMessage(gate.message || "定位校验未通过，不能开始考试。");
        return;
      }
      if (!gate.bank_key) {
        showMessage("定位门禁服务尚未升级，请联系授课教师。");
        return;
      }

      const bank = await decryptBank(gate.bank_key);
      state.questions = bank.questions;
      state.questionMap = new Map(bank.questions.map((question) => [question.id, question]));

      const lockedAttempt = await readStoredAttempt();
      if (lockedAttempt && lockedAttempt.status !== "active") {
        state.attempt = lockedAttempt;
        renderResult(lockedAttempt);
        return;
      }

      if (lockedAttempt?.status === "active") {
        state.attempt = lockedAttempt;
        state.attempt.gateTicket = gate.ticket;
        state.attempt.gateDistanceM = gate.distance_m ?? null;
        state.attempt.gateAccuracyM = gate.accuracy_m ?? null;
        state.attempt.updatedAt = Date.now();
        await writeAttempt(state.attempt);
      } else {
        state.attempt = await createAttemptSafely(identity, gate);
        if (!state.attempt) {
          showTabConflict();
          return;
        }
      }

      if (state.attempt.status !== "active") {
        renderResult(state.attempt);
        return;
      }

      if (Date.now() >= state.attempt.deadline) {
        finalizeAttempt("timeout");
        return;
      }

      renderExam();
    } catch (error) {
      console.error(error);
      showMessage("考试数据加载失败，请刷新页面后重试。");
    } finally {
      setEntryLoading(false);
    }
  }

  function readIdentity() {
    const identity = {
      name: elements.studentName.value.trim(),
      studentId: elements.studentId.value.trim(),
      college: elements.college.value.trim(),
    };

    if (identity.name.length < 2) {
      showMessage("请填写真实姓名。");
      elements.studentName.focus();
      return null;
    }
    if (identity.studentId.length < 3) {
      showMessage("请填写有效学号。");
      elements.studentId.focus();
      return null;
    }
    if (identity.college.length < 2) {
      showMessage("请填写学院名称。");
      elements.college.focus();
      return null;
    }
    if (!elements.consent.checked) {
      showMessage("请先阅读并勾选考试承诺。");
      elements.consent.focus();
      return null;
    }
    return identity;
  }

  async function createAttemptSafely(identity, gate) {
    return withCrossTabLock(async () => {
      const existing = await readStoredAttempt();
      if (existing) {
        return existing.status === "active" ? null : existing;
      }

      const now = Date.now();
      const attempt = {
        version: CONFIG.version,
        attemptId: createAttemptId(now),
        deviceId: ensureDeviceId(),
        gateTicket: gate?.ticket || null,
        gateDistanceM: gate?.distance_m ?? null,
        gateAccuracyM: gate?.accuracy_m ?? null,
        screenSwitchCount: 0,
        status: "active",
        name: identity.name,
        studentId: identity.studentId,
        college: identity.college,
        questionIds: shuffle(state.questions.map((question) => question.id)).slice(
          0,
          CONFIG.questionCount
        ),
        answers: {},
        startedAt: now,
        deadline: now + CONFIG.durationMs,
        updatedAt: now,
        completedAt: null,
        score: null,
        correctCount: null,
        submitReason: null,
      };
      await writeAttempt(attempt);
      return attempt;
    });
  }

  async function decryptBank(code) {
    if (!state.encryptedPayload) {
      const response = await fetch(CONFIG.bankUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("无法读取加密题库");
      state.encryptedPayload = await response.json();
    }

    const payload = state.encryptedPayload;
    const salt = fromBase64(payload.salt);
    const iv = fromBase64(payload.iv);
    const encrypted = fromBase64(payload.data);
    const subtle = window.crypto.subtle;
    const material = await subtle.importKey(
      "raw",
      new TextEncoder().encode(code),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    const key = await subtle.deriveKey(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt,
        iterations: payload.iterations,
      },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plaintext = await subtle.decrypt({ name: "AES-GCM", iv }, key, encrypted);
    const bank = JSON.parse(new TextDecoder().decode(plaintext));

    if (!Array.isArray(bank.questions) || bank.questions.length < CONFIG.questionCount) {
      throw new Error("题库数据不完整");
    }

    return bank;
  }

  function renderExam() {
    const attempt = state.attempt;
    if (!attempt || attempt.status !== "active") return;

    elements.introView.hidden = true;
    elements.resultView.hidden = true;
    elements.lockedView.hidden = true;
    elements.examView.hidden = false;
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>考试进行中';
    document.body.classList.add("exam-active");

    const answeredIndex = attempt.questionIds.findIndex(
      (questionId) => attempt.answers[questionId]
    );
    state.currentIndex = Math.max(0, answeredIndex);
    state.guardArmedAt = Date.now() + CONFIG.guardDelayMs;

    startTabHeartbeat();
    renderQuestion();
    syncTimer();
    state.timerInterval = window.setInterval(syncTimer, 250);
    elements.answeredCount.focus?.();
  }

  function renderQuestion() {
    const attempt = state.attempt;
    if (!attempt) return;

    const questionId = attempt.questionIds[state.currentIndex];
    const question = state.questionMap.get(questionId);
    if (!question) {
      showToast("题目加载异常，请刷新页面继续。");
      return;
    }

    const selectedAnswer = attempt.answers[questionId];
    elements.questionNumber.textContent = `第 ${state.currentIndex + 1} 题`;
    elements.questionTitle.textContent = question.prompt;
    elements.options.replaceChildren();

    for (const option of question.options) {
      const button = document.createElement("button");
      button.className = "option";
      button.type = "button";
      button.setAttribute("aria-pressed", String(selectedAnswer === option.key));

      if (selectedAnswer === option.key) button.classList.add("is-selected");

      const key = document.createElement("span");
      key.className = "option-key";
      key.textContent = option.key;

      const text = document.createElement("span");
      text.className = "option-text";
      text.textContent = option.text;

      button.append(key, text);
      button.addEventListener("click", () => selectAnswer(questionId, option.key));
      elements.options.append(button);
    }

    elements.previousButton.disabled = state.currentIndex === 0;
    elements.nextButton.disabled = state.currentIndex === attempt.questionIds.length - 1;
    renderAnswerSheet();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectAnswer(questionId, answer) {
    if (!isExamActive()) return;
    const attempt = state.attempt;
    attempt.answers[questionId] = answer;
    attempt.updatedAt = Date.now();
    scheduleSave();
    renderQuestion();
  }

  function moveQuestion(direction) {
    if (!isExamActive()) return;
    const nextIndex = state.currentIndex + direction;
    const count = state.attempt.questionIds.length;
    if (nextIndex < 0 || nextIndex >= count) return;
    state.currentIndex = nextIndex;
    renderQuestion();
  }

  function renderAnswerSheet() {
    const attempt = state.attempt;
    const answered = Object.keys(attempt.answers).filter((id) =>
      attempt.questionIds.includes(Number(id))
    ).length;
    const percentage = Math.round((answered / CONFIG.questionCount) * 100);

    elements.answeredCount.textContent = `${answered} / ${CONFIG.questionCount}`;
    elements.progressPercent.textContent = `${percentage}%`;
    elements.progressBar.value = answered;
    elements.progressBar.textContent = `${percentage}%`;
    elements.questionNav.replaceChildren();

    attempt.questionIds.forEach((questionId, index) => {
      const button = document.createElement("button");
      const isAnswered = Boolean(attempt.answers[questionId]);
      button.className = "nav-item";
      button.type = "button";
      button.textContent = String(index + 1);
      button.setAttribute(
        "aria-label",
        `第 ${index + 1} 题${isAnswered ? "，已作答" : "，未作答"}`
      );
      if (isAnswered) button.classList.add("is-answered");
      if (index === state.currentIndex) button.classList.add("is-current");
      button.addEventListener("click", () => {
        state.currentIndex = index;
        renderQuestion();
      });
      elements.questionNav.append(button);
    });
  }

  function syncTimer() {
    if (!state.attempt || state.attempt.status !== "active") return;
    const remaining = Math.max(0, state.attempt.deadline - Date.now());
    const totalSeconds = Math.ceil(remaining / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const formatted = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    elements.timer.textContent = formatted;
    elements.timerMetric.classList.toggle("is-warning", remaining <= 60_000);
    document.title = `${formatted}｜临床实践方法学期末考试`;

    if (remaining <= 0 && !state.submitting) {
      submitAttempt("timeout");
    }
  }

  function openSubmitDialog() {
    if (!isExamActive()) return;
    const unanswered = CONFIG.questionCount - getAnsweredCount();
    elements.dialogMessage.textContent =
      unanswered > 0
        ? `还有 ${unanswered} 道题未作答。提交后不能修改答案，确认提交吗？`
        : "所有题目均已作答。提交后不能修改答案，确认提交吗？";
    elements.submitDialog.hidden = false;
    elements.cancelSubmitButton.focus();
  }

  function closeSubmitDialog() {
    elements.submitDialog.hidden = true;
    elements.submitButton.focus();
  }

  function submitAttempt(reason) {
    if (!isExamActive() || state.submitting) return;
    state.submitting = true;
    finalizeAttempt(reason);
  }

  function finalizeAttempt(reason) {
    const attempt = state.attempt;
    if (!attempt) return;

    let correctCount = 0;
    for (const questionId of attempt.questionIds) {
      const given = attempt.answers[questionId];
      const question = state.questionMap.get(questionId);
      if (given && question && given === question.answer) correctCount += 1;
    }

    attempt.status = "completed";
    attempt.correctCount = correctCount;
    attempt.score = correctCount;
    attempt.submitReason = reason;
    attempt.completedAt = Date.now();
    attempt.updatedAt = attempt.completedAt;

    stopExamActivity();
    writeAttempt(attempt);
    renderResult(attempt);
    uploadAttempt(attempt);
  }

  function invalidateAttempt(reason) {
    if (!isExamActive() || state.submitting) return;
    const attempt = state.attempt;
    attempt.status = "invalidated";
    attempt.correctCount = 0;
    attempt.score = 0;
    attempt.submitReason = reason;
    attempt.completedAt = Date.now();
    attempt.updatedAt = attempt.completedAt;

    stopExamActivity();
    writeAttempt(attempt);
    renderResult(attempt);
    uploadAttempt(attempt);
  }

  function handleScreenSwitch(reason) {
    if (!isExamActive() || state.submitting) return;
    if (state.screenSwitchCycleOpen) return;
    state.screenSwitchCycleOpen = true;
    const now = Date.now();

    const attempt = state.attempt;
    attempt.screenSwitchCount = Number(attempt.screenSwitchCount || 0) + 1;
    attempt.updatedAt = now;
    writeAttempt(attempt);

    if (attempt.screenSwitchCount === 1) {
      elements.switchWarningDialog.hidden = false;
      elements.switchWarningConfirm.focus();
      return;
    }

    elements.switchWarningDialog.hidden = true;
    submitAttempt("screen_switch");
  }

  function stopExamActivity() {
    window.clearInterval(state.timerInterval);
    window.clearTimeout(state.saveTimer);
    state.timerInterval = null;
    state.saveTimer = null;
    state.guardArmedAt = 0;
    state.submitting = false;
    stopTabHeartbeat();
    document.body.classList.remove("exam-active");
    document.title = "临床实践方法学期末考试";
    elements.switchWarningDialog.hidden = true;
  }

  function renderResult(attempt) {
    stopExamActivity();
    elements.introView.hidden = true;
    elements.examView.hidden = true;
    elements.lockedView.hidden = true;
    elements.resultView.hidden = false;
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>考试已结束';
    elements.resultCard.classList.toggle("is-invalidated", attempt.status === "invalidated");
    elements.scorePanel.hidden = false;
    elements.copyReceiptButton.hidden = false;

    if (attempt.status === "invalidated") {
      elements.resultIcon.innerHTML =
        '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m10 10 12 12M22 10 10 22"/></svg>';
      elements.resultKicker.textContent = "ATTEMPT INVALIDATED";
      elements.resultTitle.textContent = "本次问卷作废";
      elements.resultMessage.textContent = `${attempt.submitReason || "检测到违规操作"}。根据考试规则，本次成绩记为 0 分，本设备不能再次作答。`;
      elements.scoreValue.textContent = "0";
    } else {
      elements.resultIcon.innerHTML =
        '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m8 16.5 5 5L24 10"/></svg>';
      elements.resultKicker.textContent = "SUBMISSION COMPLETE";
      elements.resultTitle.textContent = "试卷已提交";
      elements.resultMessage.textContent =
        attempt.submitReason === "timeout"
          ? "考试时间已结束，系统已自动提交当前答案。"
          : attempt.submitReason === "screen_switch"
            ? "检测到第二次切屏，系统已自动提交当前答案并结束考试。"
          : "答案已保存，本设备本次考试已经结束。";
      elements.scoreValue.textContent = formatScore(attempt.score);
    }

    const answered = attempt.questionIds.filter((id) => attempt.answers[id]).length;
    const rows = [
      ["姓名", attempt.name],
      ["学号", attempt.studentId],
      ["学院", attempt.college],
      ["考试编号", attempt.attemptId],
      ["作答情况", `${answered} / ${CONFIG.questionCount} 题`],
      ["提交时间", formatDateTime(attempt.completedAt)],
      [
        "考试用时",
        formatDuration(
          Math.min(
            CONFIG.durationMs,
            Math.max(0, (attempt.completedAt || Date.now()) - attempt.startedAt)
          )
        ),
      ],
    ];

    elements.receipt.replaceChildren();
    for (const [label, value] of rows) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label;
      detail.textContent = value;
      row.append(term, detail);
      elements.receipt.append(row);
    }
    updateCloudStatus(attempt);
    elements.retakePanel.hidden = !cloudConfigured();
    if (cloudConfigured()) {
      state.retakeAllowed = false;
      elements.retakePanel.classList.remove("is-allowed");
      elements.retakeMessage.textContent = "如需重考，请联系授课教师授权。";
      elements.retakeCheckButton.textContent = "检查重考权限";
      elements.retakeCheckButton.disabled = false;
      window.setTimeout(() => checkRetakePermission(attempt), 300);
    }
  }

  async function copyReceipt() {
    const attempt = state.attempt;
    if (!attempt) return;
    const isInvalid = attempt.status === "invalidated";
    const text = [
      "临床实践方法学期末考试 · 成绩凭证",
      `姓名：${attempt.name}`,
      `学号：${attempt.studentId}`,
      `学院：${attempt.college}`,
      `考试编号：${attempt.attemptId}`,
      `状态：${isInvalid ? "问卷作废（0分）" : "已提交"}`,
      `得分：${isInvalid ? 0 : formatScore(attempt.score)} / 30`,
      `答对：${attempt.correctCount} / ${CONFIG.questionCount}`,
      `提交时间：${formatDateTime(attempt.completedAt)}`,
      cloudConfigured() ? `服务器同步：${cloudStatusLabel(attempt)}` : "",
      isInvalid ? `作废原因：${attempt.submitReason}` : "",
      "",
      "请将此凭证交授课教师留存。",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await copyText(text);
      elements.copyStatus.textContent = "成绩凭证已复制";
      showToast("成绩凭证已复制");
    } catch (error) {
      console.error(error);
      elements.copyStatus.textContent = "复制失败，请截图保存本页";
    }
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    const succeeded = document.execCommand("copy");
    textarea.remove();
    if (!succeeded) throw new Error("copy failed");
  }

  function showTabConflict() {
    elements.introView.hidden = true;
    elements.examView.hidden = true;
    elements.resultView.hidden = true;
    elements.lockedView.hidden = false;
    elements.lockedTitle.textContent = "考试已在另一个窗口打开";
    elements.lockedMessage.textContent =
      "同一设备不能同时打开两份试卷。请返回正在考试的窗口；关闭其他考试窗口后，也可刷新本页继续。";
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>设备已锁定';
  }

  function scheduleSave() {
    window.clearTimeout(state.saveTimer);
    state.saveTimer = window.setTimeout(async () => {
      if (!state.attempt) return;
      state.attempt.updatedAt = Date.now();
      await writeAttempt(state.attempt);
    }, 120);
  }

  async function writeAttempt(attempt) {
    const normalized = { ...attempt, updatedAt: attempt.updatedAt || Date.now() };

    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(normalized));
    } catch (error) {
      console.warn("localStorage unavailable", error);
    }

    try {
      sessionStorage.setItem(CONFIG.storageKey, JSON.stringify(normalized));
    } catch (error) {
      console.warn("sessionStorage unavailable", error);
    }

    writeCookie(CONFIG.storageKey, normalizeForCookie(normalized), 90);

    try {
      const db = await getAttemptDb();
      await dbPut(db, "attempts", normalized, "current");
    } catch (error) {
      console.warn("IndexedDB unavailable", error);
    }
  }

  async function readStoredAttempt() {
    const candidates = [];
    const local = safeJsonParse(localStorage.getItem(CONFIG.storageKey));
    const session = safeJsonParse(sessionStorage.getItem(CONFIG.storageKey));
    const cookie = readCookie(CONFIG.storageKey);

    if (isAttempt(local)) candidates.push(local);
    if (isAttempt(session)) candidates.push(session);
    if (isAttempt(cookie)) candidates.push(cookie);

    try {
      const db = await getAttemptDb();
      const stored = await dbGet(db, "attempts", "current");
      if (isAttempt(stored)) candidates.push(stored);
    } catch (error) {
      console.warn("IndexedDB read unavailable", error);
    }

    if (!candidates.length) return null;
    candidates.sort((left, right) => {
      const statusDifference =
        (STATUS_PRIORITY[right.status] || 0) - (STATUS_PRIORITY[left.status] || 0);
      if (statusDifference) return statusDifference;
      return (right.updatedAt || 0) - (left.updatedAt || 0);
    });
    return candidates[0];
  }

  function isAttempt(value) {
    return Boolean(
      value &&
        value.version === CONFIG.version &&
        typeof value.attemptId === "string" &&
        Array.isArray(value.questionIds) &&
        value.questionIds.length === CONFIG.questionCount &&
        value.answers &&
        STATUS_PRIORITY[value.status]
    );
  }

  function normalizeForCookie(attempt) {
    return {
      version: attempt.version,
      attemptId: attempt.attemptId,
      deviceId: attempt.deviceId,
      gateTicket: attempt.gateTicket,
      gateDistanceM: attempt.gateDistanceM,
      gateAccuracyM: attempt.gateAccuracyM,
      screenSwitchCount: attempt.screenSwitchCount,
      status: attempt.status,
      name: attempt.name,
      studentId: attempt.studentId,
      college: attempt.college,
      questionIds: attempt.questionIds,
      answers: attempt.answers,
      startedAt: attempt.startedAt,
      deadline: attempt.deadline,
      updatedAt: attempt.updatedAt,
      completedAt: attempt.completedAt,
      score: attempt.score,
      correctCount: attempt.correctCount,
      submitReason: attempt.submitReason,
      cloudStatus: attempt.cloudStatus,
      cloudMessage: attempt.cloudMessage,
    };
  }

  function cloudConfigured() {
    const config = window.__EXAM_SUPABASE__;
    return Boolean(config?.url && config?.anonKey);
  }

  function cloudStatusLabel(attempt) {
    switch (attempt.cloudStatus) {
      case "synced":
        return "已上传";
      case "duplicate":
        return "服务器已有该学号记录";
      case "failed":
        return "上传失败";
      case "syncing":
        return "上传中";
      default:
        return "等待上传";
    }
  }

  function updateCloudStatus(attempt) {
    if (!elements.cloudStatus) return;
    if (!cloudConfigured()) {
      elements.cloudStatus.hidden = true;
      return;
    }

    elements.cloudStatus.hidden = false;
    elements.cloudStatus.classList.remove("is-synced", "is-failed", "is-duplicate");
    elements.retryUploadButton.hidden = true;

    if (attempt.cloudStatus === "synced") {
      elements.cloudStatus.classList.add("is-synced");
      elements.cloudStatusText.textContent = "成绩已安全上传到教师端";
    } else if (attempt.cloudStatus === "duplicate") {
      elements.cloudStatus.classList.add("is-duplicate");
      elements.cloudStatusText.textContent =
        attempt.cloudMessage || "该学号已有记录，本次未重复上传";
    } else if (attempt.cloudStatus === "failed") {
      elements.cloudStatus.classList.add("is-failed");
      if (String(attempt.cloudMessage || "").includes("定位门禁凭证")) {
        elements.cloudStatusText.textContent =
          "这条旧答题记录缺少定位凭证，请联系教师授权重考后重新作答。";
      } else {
        elements.cloudStatusText.textContent =
          `成绩暂未上传：${attempt.cloudMessage || "请联网后重试一次"}`;
        elements.retryUploadButton.hidden = false;
      }
    } else if (attempt.cloudStatus === "syncing") {
      elements.cloudStatusText.textContent = "正在上传成绩…";
    } else {
      elements.cloudStatusText.textContent = "等待上传成绩";
      elements.retryUploadButton.hidden = false;
    }
  }

  function maybeRetryCloudUpload(attempt) {
    if (
      cloudConfigured() &&
      ["pending", "failed", null, undefined].includes(attempt.cloudStatus)
    ) {
      window.setTimeout(() => uploadAttempt(attempt), 250);
    }
  }

  async function uploadAttempt(attempt) {
    if (!cloudConfigured() || !attempt) return;
    if (["synced", "duplicate", "syncing"].includes(attempt.cloudStatus)) return;

    attempt.cloudStatus = "syncing";
    attempt.updatedAt = Date.now();
    await writeAttempt(attempt);
    updateCloudStatus(attempt);

    const config = window.__EXAM_SUPABASE__;
    const endpoint = `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_submit_v2`;

    try {
      if (!attempt.gateTicket) {
        throw new Error("本次考试缺少定位门禁凭证，请返回考试首页重新开始。");
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_attempt_id: attempt.attemptId,
          p_name: attempt.name,
          p_student_id: attempt.studentId,
          p_college: attempt.college,
          p_question_ids: attempt.questionIds,
          p_answers: attempt.answers,
          p_status: attempt.status,
          p_submit_reason: attempt.submitReason || "",
          p_started_at: new Date(attempt.startedAt).toISOString(),
          p_gate_ticket: attempt.gateTicket,
        }),
      });
      const raw = await response.text();
      let result = null;
      try {
        result = raw ? JSON.parse(raw) : null;
      } catch (error) {
        console.error("Invalid Supabase response", raw);
      }

      if (!response.ok) {
        throw new Error(result?.message || `HTTP ${response.status}`);
      }

      if (result?.ok) {
        attempt.cloudStatus = "synced";
        attempt.cloudMessage = "";
        attempt.correctCount = Number(result.correct_count);
        attempt.score = Number(result.score);
      } else if (result?.error === "already_submitted") {
        attempt.cloudStatus = "duplicate";
        attempt.cloudMessage = result.message || "该学号已有考试记录";
      } else {
        throw new Error(result?.message || "Supabase did not accept the result");
      }
    } catch (error) {
      console.error("Score upload failed", error);
      attempt.cloudStatus = "failed";
      attempt.cloudMessage = error instanceof Error ? error.message : String(error);
    }

    attempt.updatedAt = Date.now();
    await writeAttempt(attempt);
    if (state.attempt?.attemptId === attempt.attemptId) {
      state.attempt = attempt;
      renderResult(attempt);
    }
  }

  async function checkExamGate(studentId) {
    if (!cloudConfigured()) {
      return {
        ok: false,
        message: "考试服务尚未配置，请联系授课教师。",
      };
    }
    if (!navigator.geolocation) {
      return {
        ok: false,
        message: "当前浏览器不支持定位，不能开始受定位保护的考试。",
      };
    }

    try {
      const config = window.__EXAM_SUPABASE__;
      const presenceResponse = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_presence_check`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p_student_id: studentId }),
        }
      );
      const presence = await presenceResponse.json();
      if (presenceResponse.ok && presence?.ok) return presence;
      if (presence?.error === "gate_closed") return presence;

      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_gate_check`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_student_id: studentId,
            p_latitude: position.coords.latitude,
            p_longitude: position.coords.longitude,
            p_accuracy: position.coords.accuracy,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      return data;
    } catch (error) {
      let message = "定位校验失败，请确认已开启定位权限并重试。";
      if (error?.code === 1) {
        message = "你拒绝了定位权限。请允许定位后重试，或联系教师现场确认放行。";
      } else if (error?.code === 2) {
        message = "无法获取当前位置，请到信号较好的位置重试，或联系教师现场确认放行。";
      } else if (error?.code === 3) {
        message = "定位超时，请重新点击开始考试，或联系教师现场确认放行。";
      } else if (error?.message) {
        message = error.message;
      }
      return { ok: false, message };
    }
  }

  async function checkRetakePermission(attempt) {
    if (!cloudConfigured() || !attempt || state.retakeChecking) return false;
    state.retakeChecking = true;
    try {
      const config = window.__EXAM_SUPABASE__;
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_retake_status`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p_student_id: attempt.studentId }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      state.retakeAllowed = Boolean(data.allowed);
      elements.retakePanel.classList.toggle("is-allowed", state.retakeAllowed);
      elements.retakeMessage.textContent = state.retakeAllowed
        ? "授课教师已允许你重考一次。点击下方按钮清除本机记录后重新开始。"
        : "教师尚未开放重考权限。如需重考，请先联系授课教师。";
      elements.retakeCheckButton.textContent = state.retakeAllowed
        ? "清除本机记录并重新开始"
        : "重新检查重考权限";
      return state.retakeAllowed;
    } catch (error) {
      console.error("Retake permission check failed", error);
      elements.retakeMessage.textContent = "暂时无法检查重考权限，请稍后重试。";
      return false;
    } finally {
      state.retakeChecking = false;
      elements.retakeCheckButton.disabled = false;
    }
  }

  async function handleRetakeButton() {
    const attempt = state.attempt;
    if (!attempt) return;

    if (!state.retakeAllowed) {
      elements.retakeCheckButton.disabled = true;
      elements.retakeCheckButton.textContent = "正在检查…";
      await checkRetakePermission(attempt);
      return;
    }

    const confirmed = window.confirm("教师已授权一次重考。确认清除本机当前成绩并重新开始吗？");
    if (!confirmed) return;

    elements.retakeCheckButton.disabled = true;
    elements.retakeCheckButton.textContent = "正在重置…";
    await clearLocalAttempt();
    window.location.replace(window.location.pathname);
  }

  async function clearLocalAttempt() {
    try {
      localStorage.removeItem(CONFIG.storageKey);
    } catch (error) {
      console.warn(error);
    }
    try {
      sessionStorage.removeItem(CONFIG.storageKey);
    } catch (error) {
      console.warn(error);
    }
    document.cookie = `${CONFIG.storageKey}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Strict`;
    try {
      const db = await getAttemptDb();
      await dbDelete(db, "attempts", "current");
    } catch (error) {
      console.warn(error);
    }
  }

  function ensureDeviceId() {
    let id = localStorage.getItem(CONFIG.deviceKey);
    if (!id) id = readCookie(CONFIG.deviceKey);
    if (!id) id = createRandomId(12);

    try {
      localStorage.setItem(CONFIG.deviceKey, id);
    } catch (error) {
      console.warn(error);
    }
    writeCookie(CONFIG.deviceKey, JSON.stringify(id), 3650);
    return id;
  }

  function getAttemptDb() {
    if (state.dbPromise) return state.dbPromise;
    state.dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB unsupported"));
        return;
      }
      const request = indexedDB.open(CONFIG.dbName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("attempts")) {
          db.createObjectStore("attempts");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return state.dbPromise;
  }

  function dbPut(db, storeName, value, key) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function dbGet(db, storeName, key) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readonly");
      const request = transaction.objectStore(storeName).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function dbDelete(db, storeName, key) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function startTabHeartbeat() {
    stopTabHeartbeat();
    updateTabHeartbeat();
    state.lockInterval = window.setInterval(updateTabHeartbeat, 2200);
  }

  function updateTabHeartbeat() {
    try {
      localStorage.setItem(
        CONFIG.lockKey,
        JSON.stringify({
          tabId: state.tabId,
          attemptId: state.attempt?.attemptId,
          updatedAt: Date.now(),
        })
      );
    } catch (error) {
      console.warn(error);
    }
  }

  function stopTabHeartbeat() {
    window.clearInterval(state.lockInterval);
    state.lockInterval = null;
    const lock = readActiveTabLock();
    if (lock?.tabId === state.tabId) {
      try {
        localStorage.removeItem(CONFIG.lockKey);
      } catch (error) {
        console.warn(error);
      }
    }
  }

  function readActiveTabLock() {
    const lock = safeJsonParse(localStorage.getItem(CONFIG.lockKey));
    return lock && typeof lock.tabId === "string" ? lock : null;
  }

  function getOrCreateTabId() {
    let id = null;
    try {
      id = sessionStorage.getItem(CONFIG.tabKey);
    } catch (error) {
      console.warn(error);
    }
    if (!id) {
      id = createRandomId(8);
      try {
        sessionStorage.setItem(CONFIG.tabKey, id);
      } catch (error) {
        console.warn(error);
      }
    }
    return id;
  }

  async function withCrossTabLock(callback) {
    if (navigator.locks?.request) {
      return navigator.locks.request("cpm_exam_start_v1", callback);
    }
    return callback();
  }

  function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const randomIndex = randomInt(index + 1);
      [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
    }
    return result;
  }

  function randomInt(max) {
    const buffer = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    do {
      window.crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);
    return buffer[0] % max;
  }

  function createRandomId(length) {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(length);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  }

  function createAttemptId(timestamp) {
    const date = new Date(timestamp);
    const datePart = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("");
    return `CPM-${datePart}-${createRandomId(8)}`;
  }

  function isExamActive() {
    return Boolean(
      state.attempt?.status === "active" &&
        state.questions.length &&
        !elements.examView.hidden
    );
  }

  function getAnsweredCount() {
    if (!state.attempt) return 0;
    return state.attempt.questionIds.filter((id) => Boolean(state.attempt.answers[id])).length;
  }

  function setEntryLoading(isLoading) {
    elements.loadingOverlay.hidden = !isLoading;
    elements.enterButton.disabled = isLoading;
  }

  function showMessage(message) {
    elements.formMessage.textContent = message;
  }

  function clearMessage() {
    elements.formMessage.textContent = "";
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("is-visible");
    }, 2600);
  }

  function formatScore(value) {
    return Number.isInteger(value) ? String(value) : Number(value).toFixed(1);
  }

  function formatDateTime(timestamp) {
    if (!timestamp) return "—";
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(timestamp));
  }

  function formatDuration(milliseconds) {
    const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}分${String(seconds).padStart(2, "0")}秒`;
  }

  function safeJsonParse(raw) {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function writeCookie(name, value, days) {
    const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
    const serialized =
      typeof value === "string" ? value : encodeBase64Url(JSON.stringify(value));
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${encodeURIComponent(serialized)}; expires=${expires}; path=/; SameSite=Strict${secure}`;
  }

  function readCookie(name) {
    const prefix = `${name}=`;
    const entry = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    if (!entry) return null;

    try {
      const serialized = decodeURIComponent(entry.slice(prefix.length));
      if (serialized.startsWith("{")) return JSON.parse(serialized);
      return safeJsonParse(decodeBase64Url(serialized));
    } catch (error) {
      return null;
    }
  }

  function encodeBase64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeBase64Url(value) {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function fromBase64(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }
})();
