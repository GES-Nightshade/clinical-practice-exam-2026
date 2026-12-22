(() => {
  "use strict";

  const SETTINGS = window.__EXAM_SETTINGS__ || {};
  const CONFIG = Object.freeze({
    version: 7,
    title: SETTINGS.title || "全国籼米统一招生考试",
    bankUrl: window.__EXAM_BANK_URL__ || "./questions.json",
    questionCount: Number(SETTINGS.questionCount) || 100,
    durationMs: (Number(SETTINGS.durationMinutes) || 60) * 60 * 1000,
    accessCode: SETTINGS.accessCode || "",
    storageKey: "pal_exam_attempt_v7",
    deviceKey: "pal_exam_device_v7",
    lockKey: "pal_exam_active_tab_v7",
    tabKey: "pal_exam_tab_id_v7",
    dbName: "pal_exam_guard_v7",
    guardDelayMs: 900,
    lockTtlMs: 8000,
  });

  const STATUS_PRIORITY = Object.freeze({
    active: 1,
    completed: 2,
    invalidated: 3,
  });
  const SECTION_ORDER = Object.freeze([
    "仙剑一",
    "仙剑二",
    "仙剑三",
    "仙剑三外",
    "仙剑四",
    "仙剑五",
    "仙剑五前",
    "仙剑六",
    "仙剑七",
    "跨代题目",
  ]);

  const elements = {
    introView: document.querySelector("#intro-view"),
    firstChoiceView: document.querySelector("#first-choice-view"),
    firstChoiceDescription: document.querySelector("#first-choice-description"),
    firstChoiceGrid: document.querySelector("#first-choice-grid"),
    firstChoiceSpecial: document.querySelector("#first-choice-special"),
    firstChoiceStatus: document.querySelector("#first-choice-status"),
    firstChoiceBack: document.querySelector("#first-choice-back"),
    firstChoiceSkip: document.querySelector("#first-choice-skip"),
    firstChoiceConfirm: document.querySelector("#first-choice-confirm"),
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
    nickname: document.querySelector("#nickname"),
    province: document.querySelector("#province"),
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
    questionPanel: document.querySelector(".question-panel"),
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
    announcementDialog: document.querySelector("#announcement-dialog"),
    announcementCloseButton: document.querySelector("#announcement-close-button"),
    announcementConfirmButton: document.querySelector("#announcement-confirm-button"),
    dialogMessage: document.querySelector("#dialog-message"),
    cancelSubmitButton: document.querySelector("#cancel-submit-button"),
    confirmSubmitButton: document.querySelector("#confirm-submit-button"),
    resultCard: document.querySelector("#result-card"),
    resultIcon: document.querySelector("#result-icon"),
    resultKicker: document.querySelector("#result-kicker"),
    resultTitle: document.querySelector("#result-title"),
    resultMessage: document.querySelector("#result-message"),
    resultTabs: document.querySelector("#result-tabs"),
    resultTabButtons: [...document.querySelectorAll("[data-result-tab]")],
    resultTabPanels: [...document.querySelectorAll("[data-result-tab-panel]")],
    scorePanel: document.querySelector("#score-panel"),
    scoreValue: document.querySelector("#score-value"),
    sectionScorePanel: document.querySelector("#section-score-panel"),
    sectionScoreGrid: document.querySelector("#section-score-grid"),
    volunteerPanel: document.querySelector("#volunteer-panel"),
    volunteerScore: document.querySelector("#volunteer-score"),
    volunteerEligibleCount: document.querySelector("#volunteer-eligible-count"),
    volunteerFormSection: document.querySelector("#volunteer-form-section"),
    volunteerSchoolList: document.querySelector("#volunteer-school-list"),
    volunteerSelectionText: document.querySelector("#volunteer-selection-text"),
    volunteerConfirmButton: document.querySelector("#volunteer-confirm-button"),
    volunteerStatus: document.querySelector("#volunteer-status"),
    admissionNotice: document.querySelector("#admission-notice"),
    admissionFirstChoiceBadge: document.querySelector("#admission-first-choice-badge"),
    admissionGreeting: document.querySelector("#admission-greeting"),
    admissionSchoolName: document.querySelector("#admission-school-name"),
    admissionSchoolTenet: document.querySelector("#admission-school-tenet"),
    admissionSchoolSlogan: document.querySelector("#admission-school-slogan"),
    downloadAdmissionButton: document.querySelector("#download-admission-button"),
    downloadAdmissionStatus: document.querySelector("#download-admission-status"),
    firstChoiceDecision: document.querySelector("#first-choice-decision"),
    firstChoiceDecisionText: document.querySelector("#first-choice-decision-text"),
    firstChoiceAcceptButton: document.querySelector("#first-choice-accept-button"),
    firstChoiceTransferButton: document.querySelector("#first-choice-transfer-button"),
    firstChoiceDecisionStatus: document.querySelector("#first-choice-decision-status"),
    firstChoiceResultBanner: document.querySelector("#first-choice-result-banner"),
    schoolRankingsTotal: document.querySelector("#school-rankings-total"),
    schoolRankingsStatus: document.querySelector("#school-rankings-status"),
    schoolRankingsList: document.querySelector("#school-rankings-list"),
    firstChoiceStatsTotal: document.querySelector("#first-choice-stats-total"),
    firstChoiceStatsStatus: document.querySelector("#first-choice-stats-status"),
    firstChoiceStatsList: document.querySelector("#first-choice-stats-list"),
    answerReview: document.querySelector("#answer-review"),
    answerReviewList: document.querySelector("#answer-review-list"),
    reviewFilters: [...document.querySelectorAll("[data-review-filter]")],
    leaderboardPanel: document.querySelector("#leaderboard-panel"),
    leaderboardMyRank: document.querySelector("#leaderboard-my-rank"),
    leaderboardStatus: document.querySelector("#leaderboard-status"),
    leaderboardList: document.querySelector("#leaderboard-list"),
    provinceStatsPanel: document.querySelector("#province-stats-panel"),
    provinceMyLabel: document.querySelector("#province-my-label"),
    provinceStatsStatus: document.querySelector("#province-stats-status"),
    provinceStatsList: document.querySelector("#province-stats-list"),
    feedbackPanel: document.querySelector("#feedback-panel"),
    feedbackInput: document.querySelector("#feedback-input"),
    feedbackSubmitButton: document.querySelector("#feedback-submit-button"),
    feedbackStatus: document.querySelector("#feedback-status"),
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
    retakeLocked: false,
    screenSwitchCycleOpen: false,
    reviewFilter: "all",
    activeResultTab: "summary",
    admissionsSchools: Array.isArray(window.__EXAM_ADMISSIONS__?.schools)
      ? window.__EXAM_ADMISSIONS__.schools
      : [],
    selectedSchoolId: "",
    admission: null,
    admissionChecking: false,
    admissionRequesting: false,
    firstChoiceRecording: false,
    onlineClientId: getOrCreateOnlineClientId(),
    onlineHeartbeatTimer: null,
    pendingIdentity: null,
    pendingFirstChoiceSchoolId: "",
    firstChoiceSchool: null,
    admissionFromFirstChoice: false,
    leaderboardInterval: null,
    announcementContext: "",
    announcementPreviousFocus: null,
  };

  init();

  async function init() {
    bindEvents();
    startOnlinePresence();
    if (
      ["127.0.0.1", "localhost"].includes(window.location.hostname) &&
      new URLSearchParams(window.location.search).get("reset") === "1"
    ) {
      await clearLocalAttempt();
      window.history.replaceState(null, "", window.location.pathname);
    }
    state.attempt = await readStoredAttempt();

    if (state.attempt?.status === "completed" || state.attempt?.status === "invalidated") {
      await ensureAttemptReview(state.attempt);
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
      elements.enterButton.querySelector("span").textContent = "继续作答";
      elements.enterButton.focus();
      maybeShowAnnouncement("home");
      return;
    }

    elements.nickname.focus();
    maybeShowAnnouncement("home");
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
    elements.announcementCloseButton.addEventListener("click", closeAnnouncement);
    elements.announcementConfirmButton.addEventListener("click", closeAnnouncement);
    elements.announcementDialog.addEventListener("click", (event) => {
      if (event.target === elements.announcementDialog) closeAnnouncement();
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
    for (const button of elements.reviewFilters) {
      button.addEventListener("click", () => {
        state.reviewFilter = button.dataset.reviewFilter || "all";
        if (state.attempt) renderAnswerReview(state.attempt);
      });
    }
    for (const button of elements.resultTabButtons) {
      button.addEventListener("click", () => {
        setResultTab(button.dataset.resultTab || "summary");
      });
      button.addEventListener("keydown", handleResultTabKeydown);
    }
    elements.feedbackSubmitButton.addEventListener("click", () => {
      if (state.attempt) submitFeedback(state.attempt);
    });
    elements.volunteerConfirmButton.addEventListener("click", () => {
      if (state.attempt) submitAdmission(state.attempt);
    });
    elements.firstChoiceView.addEventListener("click", (event) => {
      const button = event.target.closest(".first-choice-school");
      if (button) selectPendingFirstChoice(button.dataset.schoolId);
    });
    elements.firstChoiceBack.addEventListener("click", returnFromFirstChoice);
    elements.firstChoiceSkip.addEventListener("click", () => completeFirstChoice(""));
    elements.firstChoiceConfirm.addEventListener("click", () => {
      if (state.pendingFirstChoiceSchoolId) {
        completeFirstChoice(state.pendingFirstChoiceSchoolId);
      }
    });
    elements.downloadAdmissionButton.addEventListener("click", downloadAdmissionNotice);
    elements.firstChoiceAcceptButton.addEventListener("click", () => {
      if (state.attempt) acceptFirstChoiceAdmission(state.attempt);
    });
    elements.firstChoiceTransferButton.addEventListener("click", () => {
      if (state.attempt) transferFirstChoice(state.attempt);
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        state.screenSwitchCycleOpen = false;
      }
      if (
        shouldMonitorScreenSwitch() &&
        document.hidden &&
        isExamActive() &&
        Date.now() >= state.guardArmedAt
      ) {
        handleScreenSwitch("页面或应用切换");
      }
    });

    window.addEventListener("blur", () => {
      if (
        shouldMonitorScreenSwitch() &&
        isExamActive() &&
        Date.now() >= state.guardArmedAt
      ) {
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
      if (state.attempt?.status === "active") {
        window.clearTimeout(state.saveTimer);
        state.attempt.updatedAt = Date.now();
        writeAttempt(state.attempt);
        stopTabHeartbeat();
      }
    });

    window.addEventListener("online", () => {
      if (state.attempt?.cloudStatus === "failed") uploadAttempt(state.attempt);
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !elements.announcementDialog.hidden) {
        closeAnnouncement();
        return;
      }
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

  function maybeShowAnnouncement(context) {
    if (!elements.announcementDialog || state.announcementContext) return;
    const storageKey = `pal_exam_announcement_${context}_v1`;
    try {
      if (sessionStorage.getItem(storageKey) === "1") return;
    } catch (error) {
      console.warn("Announcement sessionStorage unavailable", error);
    }

    state.announcementContext = context;
    state.announcementPreviousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    elements.announcementDialog.hidden = false;
    document.body.classList.add("announcement-open");
    window.requestAnimationFrame(() => {
      elements.announcementConfirmButton.focus({ preventScroll: true });
    });
  }

  function closeAnnouncement() {
    if (!elements.announcementDialog || elements.announcementDialog.hidden) return;
    const context = state.announcementContext;
    elements.announcementDialog.hidden = true;
    document.body.classList.remove("announcement-open");
    state.announcementContext = "";
    if (context) {
      try {
        sessionStorage.setItem(`pal_exam_announcement_${context}_v1`, "1");
      } catch (error) {
        console.warn("Announcement sessionStorage unavailable", error);
      }
    }
    const previousFocus = state.announcementPreviousFocus;
    state.announcementPreviousFocus = null;
    if (previousFocus?.isConnected && previousFocus.getClientRects().length) {
      previousFocus.focus({ preventScroll: true });
    }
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
    const nickname = isResume ? state.attempt.nickname : identity.nickname;

    setEntryLoading(true);
    const loadingFailsafe = window.setTimeout(() => {
      elements.loadingOverlay.hidden = true;
      elements.enterButton.disabled = false;
      showMessage("试卷加载超时，请刷新页面后重试。");
    }, 12000);
    Promise.resolve(window.PalMusic?.enableForExam?.()).catch(() => {});

    try {
      const unlock = await unlockBank(nickname, { allowExisting: isResume });
      if (!unlock.ok) {
        showMessage(formatGateUnavailableMessage(unlock));
        return;
      }
      if (!unlock.bank_key) {
        showMessage("题库密钥不可用，请联系发布人。");
        return;
      }

      const bank = await decryptBank(unlock.bank_key);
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
        state.attempt.updatedAt = Date.now();
        await writeAttempt(state.attempt);
      } else {
        state.pendingIdentity = identity;
        showFirstChoiceView(identity);
        return;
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
      window.clearTimeout(loadingFailsafe);
      setEntryLoading(false);
    }
  }

  function showFirstChoiceView(identity) {
    state.pendingFirstChoiceSchoolId = "";
    elements.firstChoiceGrid.replaceChildren();
    elements.firstChoiceSpecial.replaceChildren();
    elements.firstChoiceBack.disabled = false;
    elements.firstChoiceSkip.disabled = false;
    elements.firstChoiceConfirm.disabled = true;
    elements.firstChoiceConfirm.textContent = "确认一志愿并入场";
    elements.firstChoiceStatus.textContent = "";
    elements.firstChoiceDescription.textContent =
      `籼米 ${identity.nickname}，请在答题开始前选择一所心仪门派作为第一志愿。`;

    const schools = [...state.admissionsSchools].sort((left, right) =>
      left.name.localeCompare(right.name, "zh-CN"),
    );
    for (const school of schools.filter((item) => item.id !== "xianmeng")) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "first-choice-school";
      button.dataset.schoolId = school.id;
      button.textContent = school.name;
      button.setAttribute("aria-pressed", "false");
      elements.firstChoiceGrid.append(button);
    }
    const xianmeng = schools.find((school) => school.id === "xianmeng");
    if (xianmeng) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "first-choice-school first-choice-xianmeng";
      button.dataset.schoolId = xianmeng.id;
      button.textContent = "不加入任何门派，我要做仙盟盟主！";
      button.setAttribute("aria-pressed", "false");
      elements.firstChoiceSpecial.append(button);
    }

    elements.introView.hidden = true;
    elements.examView.hidden = true;
    elements.resultView.hidden = true;
    elements.lockedView.hidden = true;
    elements.firstChoiceView.hidden = false;
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>一志愿填报';
    window.scrollTo({ top: 0, behavior: "auto" });
    sendOnlineHeartbeat();
  }

  function selectPendingFirstChoice(schoolId) {
    const school = state.admissionsSchools.find((item) => item.id === schoolId);
    if (!school) return;
    state.pendingFirstChoiceSchoolId = schoolId;
    for (const button of elements.firstChoiceView.querySelectorAll(
      ".first-choice-school",
    )) {
      const selected = button.dataset.schoolId === schoolId;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    elements.firstChoiceStatus.textContent = `已选择第一志愿：${school.name}`;
    elements.firstChoiceConfirm.disabled = false;
  }

  function returnFromFirstChoice() {
    elements.firstChoiceView.hidden = true;
    elements.introView.hidden = false;
    state.pendingIdentity = null;
    state.pendingFirstChoiceSchoolId = "";
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>安全答题';
    window.scrollTo({ top: 0, behavior: "auto" });
    sendOnlineHeartbeat();
  }

  async function completeFirstChoice(firstChoiceSchoolId) {
    if (!state.pendingIdentity) return;
    elements.firstChoiceConfirm.disabled = true;
    elements.firstChoiceSkip.disabled = true;
    elements.firstChoiceBack.disabled = true;
    elements.firstChoiceConfirm.textContent = "正在入场…";
    elements.firstChoiceStatus.textContent = "正在创建试卷并开始计时…";

    try {
      const gate = await unlockBank(state.pendingIdentity.nickname);
      if (!gate.ok) {
        elements.firstChoiceStatus.textContent = formatGateUnavailableMessage(gate);
        elements.firstChoiceBack.disabled = false;
        elements.firstChoiceSkip.disabled = false;
        elements.firstChoiceConfirm.disabled = !firstChoiceSchoolId;
        elements.firstChoiceConfirm.textContent = "确认一志愿并入场";
        return;
      }
      state.attempt = await createAttemptSafely(
        state.pendingIdentity,
        firstChoiceSchoolId,
      );
      if (!state.attempt) {
        showTabConflict();
        return;
      }
      state.pendingIdentity = null;
      state.pendingFirstChoiceSchoolId = "";
      elements.firstChoiceView.hidden = true;
      renderExam();
    } catch (error) {
      console.error(error);
      elements.firstChoiceStatus.textContent = "入场失败，请稍后重试。";
      elements.firstChoiceBack.disabled = false;
      elements.firstChoiceSkip.disabled = false;
      elements.firstChoiceConfirm.disabled = !firstChoiceSchoolId;
      elements.firstChoiceConfirm.textContent = "确认一志愿并入场";
    }
  }

  function readIdentity() {
    const identity = {
      nickname: elements.nickname.value.trim(),
      province: elements.province.value,
    };

    if (identity.nickname.length < 2) {
      showMessage("请填写至少 2 个字符的昵称。");
      elements.nickname.focus();
      return null;
    }
    if (identity.nickname.length > 24) {
      showMessage("昵称不能超过 24 个字符。");
      elements.nickname.focus();
      return null;
    }
    if (!identity.province) {
      showMessage("请选择所属地域；如不想填写省份，可选择“散修”。");
      elements.province.focus();
      return null;
    }
    if (!elements.consent.checked) {
      showMessage("请先阅读并勾选考试承诺。");
      elements.consent.focus();
      return null;
    }
    return identity;
  }

  async function createAttemptSafely(identity, firstChoiceSchoolId = "") {
    return withCrossTabLock(async () => {
      const existing = await readStoredAttempt();
      if (existing) {
        return existing.status === "active" ? null : existing;
      }

      const now = Date.now();
      const firstChoiceSchool = state.admissionsSchools.find(
        (school) => school.id === firstChoiceSchoolId,
      );
      const attempt = {
        version: CONFIG.version,
        attemptId: createAttemptId(now),
        deviceId: ensureDeviceId(),
        screenSwitchCount: 0,
        status: "active",
        nickname: identity.nickname,
        nicknameKey: normalizeNickname(identity.nickname),
        province: identity.province,
        firstChoiceSchoolId: firstChoiceSchool?.id || "",
        firstChoiceSchoolName: firstChoiceSchool?.name || "",
        firstChoiceDeferred: false,
        firstChoiceRecorded: false,
        questionIds: state.questions
          .map((question) => question.id)
          .slice(0, CONFIG.questionCount),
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
      if (!response.ok) throw new Error("无法读取题库");
      state.encryptedPayload = await response.json();
    }

    const payload = state.encryptedPayload;
    let bank = payload;
    if (!Array.isArray(payload.questions)) {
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
      bank = JSON.parse(new TextDecoder().decode(plaintext));
    }

    if (!Array.isArray(bank.questions) || bank.questions.length < CONFIG.questionCount) {
      throw new Error("题库数据不完整");
    }
    bank.questions.sort((left, right) => {
      const leftOrder = SECTION_ORDER.indexOf(left.sourceSheet);
      const rightOrder = SECTION_ORDER.indexOf(right.sourceSheet);
      return (leftOrder === -1 ? 999 : leftOrder) - (rightOrder === -1 ? 999 : rightOrder) ||
        Number(left.id) - Number(right.id);
    });

    return bank;
  }

  async function ensureAttemptReview(attempt) {
    if (!attempt) return;
    const hasReview = Array.isArray(attempt.reviewItems) && attempt.reviewItems.length;
    const hasSectionScores =
      Array.isArray(attempt.sectionScores) && attempt.sectionScores.length;
    if (hasReview && hasSectionScores) return;
    if (!CONFIG.accessCode) return;

    try {
      const bank = await decryptBank(CONFIG.accessCode);
      state.questions = bank.questions;
      state.questionMap = new Map(
        bank.questions.map((question) => [question.id, question]),
      );
      attempt.sectionScores = calculateSectionScores(attempt);
      attempt.reviewItems = buildAnswerReview(attempt);
      attempt.updatedAt = Date.now();
      await writeAttempt(attempt);
    } catch (error) {
      console.warn("Unable to rebuild answer review", error);
    }
  }

  function renderExam() {
    const attempt = state.attempt;
    if (!attempt || attempt.status !== "active") return;

    elements.introView.hidden = true;
    elements.firstChoiceView.hidden = true;
    elements.resultView.hidden = true;
    elements.lockedView.hidden = true;
    elements.examView.hidden = false;
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>考试进行中';
    document.body.classList.add("exam-active");
    sendOnlineHeartbeat();

    const answeredIndex = attempt.questionIds.findIndex(
      (questionId) => attempt.answers[questionId]
    );
    state.currentIndex = Math.max(0, answeredIndex);
    state.guardArmedAt = Date.now() + CONFIG.guardDelayMs;

    startTabHeartbeat();
    renderQuestion({ scrollToQuestion: true });
    syncTimer();
    state.timerInterval = window.setInterval(syncTimer, 250);
    elements.answeredCount.focus?.();
  }

  function renderQuestion({ scrollToQuestion = false } = {}) {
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
    elements.questionTitle.textContent = formatQuestionTitle(question);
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
    if (scrollToQuestion) {
      const panelTop =
        elements.questionPanel.getBoundingClientRect().top + window.scrollY - 10;
      window.scrollTo({ top: Math.max(0, panelTop), behavior: "auto" });
    }
  }

  function selectAnswer(questionId, answer) {
    if (!isExamActive()) return;
    const attempt = state.attempt;
    attempt.answers[questionId] = answer;
    attempt.updatedAt = Date.now();
    scheduleSave();
    renderQuestion();
  }

  function formatQuestionTitle(question) {
    const section = question.sourceSheet === "跨代题目"
      ? "【跨代题目】"
      : `【${question.sourceSheet}】`;
    const setter = question.setter ? `（出题人：${question.setter}）` : "";
    return `${section}${question.prompt}${setter}`;
  }

  function moveQuestion(direction) {
    if (!isExamActive()) return;
    const nextIndex = state.currentIndex + direction;
    const count = state.attempt.questionIds.length;
    if (nextIndex < 0 || nextIndex >= count) return;
    state.currentIndex = nextIndex;
    renderQuestion({ scrollToQuestion: true });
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
        renderQuestion({ scrollToQuestion: true });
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
    document.title = `${formatted}｜${CONFIG.title}`;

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
    attempt.sectionScores = calculateSectionScores(attempt);
    attempt.reviewItems = buildAnswerReview(attempt);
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
    attempt.sectionScores = calculateSectionScores(attempt);
    attempt.reviewItems = buildAnswerReview(attempt);
    attempt.submitReason = reason;
    attempt.completedAt = Date.now();
    attempt.updatedAt = attempt.completedAt;

    stopExamActivity();
    writeAttempt(attempt);
    renderResult(attempt);
    uploadAttempt(attempt);
  }

  function buildAnswerReview(attempt) {
    return (attempt.questionIds || [])
      .map((questionId, index) => {
        const question = state.questionMap.get(Number(questionId));
        if (!question) return null;
        const selected = String(attempt.answers?.[questionId] || "")
          .trim()
          .toUpperCase();
        return {
          number: index + 1,
          questionId: Number(questionId),
          sourceSheet: question.sourceSheet,
          prompt: question.prompt,
          setter: question.setter || "",
          options: question.options.map((option) => ({
            key: option.key,
            text: option.text,
          })),
          selected,
          correctAnswer: question.answer,
          isCorrect: selected === question.answer,
        };
      })
      .filter(Boolean);
  }

  function calculateSectionScores(attempt) {
    const scores = new Map(
      SECTION_ORDER.map((section) => [
        section,
        { section, correct: 0, total: 0 },
      ]),
    );

    for (const questionId of attempt.questionIds || []) {
      const question = state.questionMap.get(Number(questionId));
      if (!question) continue;
      if (!scores.has(question.sourceSheet)) {
        scores.set(question.sourceSheet, {
          section: question.sourceSheet,
          correct: 0,
          total: 0,
        });
      }
      const score = scores.get(question.sourceSheet);
      score.total += 1;
      if (
        attempt.status === "completed" &&
        attempt.answers?.[questionId] === question.answer
      ) {
        score.correct += 1;
      }
    }

    return [...scores.values()].filter((score) => score.total > 0);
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
    document.title = CONFIG.title;
    elements.switchWarningDialog.hidden = true;
  }

  function renderResult(attempt) {
    stopExamActivity();
    elements.introView.hidden = true;
    elements.firstChoiceView.hidden = true;
    elements.examView.hidden = true;
    elements.lockedView.hidden = true;
    elements.resultView.hidden = false;
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>考试已结束';
    sendOnlineHeartbeat();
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
    renderSectionScores(attempt);
    renderVolunteer(attempt);
    renderAnswerReview(attempt);
    startLeaderboard(attempt);
    state.activeResultTab = "volunteer";
    setupResultTabs(attempt);

    const answered = attempt.questionIds.filter((id) => attempt.answers[id]).length;
    const rows = [
      ["昵称", attempt.nickname],
      ["所属地域", provinceLabel(attempt.province)],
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
      state.retakeLocked = false;
      elements.retakePanel.classList.remove("is-allowed");
      elements.retakeMessage.textContent = "如需重考，请联系授课教师授权。";
      elements.retakeCheckButton.textContent = "检查重考权限";
      elements.retakeCheckButton.disabled = false;
      window.setTimeout(() => checkRetakePermission(attempt), 300);
    }
    maybeShowAnnouncement("result");
  }

  function setupResultTabs(attempt) {
    const available = new Set(["summary", "join"]);
    if (Array.isArray(attempt.reviewItems) && attempt.reviewItems.length) {
      available.add("answer");
    }
    if (
      attempt.status !== "invalidated" &&
      state.admissionsSchools.length > 0 &&
      Number.isFinite(Number(attempt.score))
    ) {
      available.add("volunteer");
    }
    if (cloudConfigured()) {
      available.add("leaderboard");
      available.add("province");
      available.add("feedback");
    }

    for (const button of elements.resultTabButtons) {
      const tabName = button.dataset.resultTab || "";
      const isAvailable = available.has(tabName);
      button.hidden = !isAvailable;
      button.disabled = !isAvailable;
    }

    setResultTab(available.has(state.activeResultTab) ? state.activeResultTab : "summary");
  }

  function setResultTab(tabName, { focus = false } = {}) {
    const targetButton = elements.resultTabButtons.find(
      (button) => button.dataset.resultTab === tabName && !button.hidden,
    );
    const activeTab = targetButton?.dataset.resultTab || "summary";
    state.activeResultTab = activeTab;

    for (const button of elements.resultTabButtons) {
      const isActive = button.dataset.resultTab === activeTab && !button.hidden;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-selected", String(isActive));
      button.tabIndex = isActive ? 0 : -1;
    }

    for (const panel of elements.resultTabPanels) {
      const isActive = panel.dataset.resultTabPanel === activeTab;
      panel.hidden = !isActive;
      panel.classList.toggle("is-active", isActive);
    }

    if (focus) targetButton?.focus();
    if (activeTab === "volunteer" && cloudConfigured()) {
      loadSchoolRankings();
      loadFirstChoiceStats();
    }
  }

  function handleResultTabKeydown(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const buttons = elements.resultTabButtons.filter((button) => !button.hidden);
    if (!buttons.length) return;
    const currentIndex = buttons.indexOf(event.currentTarget);
    let nextIndex = currentIndex;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = buttons.length - 1;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % buttons.length;
    event.preventDefault();
    const nextButton = buttons[nextIndex];
    setResultTab(nextButton.dataset.resultTab || "summary", { focus: true });
  }

  function renderSectionScores(attempt) {
    const scores =
      Array.isArray(attempt.sectionScores) && attempt.sectionScores.length
        ? attempt.sectionScores
        : calculateSectionScores(attempt);
    elements.sectionScoreGrid.replaceChildren();
    elements.sectionScorePanel.hidden = scores.length === 0;

    for (const score of scores) {
      const card = document.createElement("div");
      card.className = "section-score-item";
      const label = document.createElement("span");
      label.textContent = score.section;
      const value = document.createElement("strong");
      value.textContent = `${score.correct}/${score.total}`;
      card.append(label, value);
      elements.sectionScoreGrid.append(card);
    }
  }

  function renderVolunteer(attempt) {
    state.selectedSchoolId = "";
    state.admission = null;
    state.firstChoiceSchool = null;
    state.admissionFromFirstChoice = false;
    state.admissionRequesting = false;
    elements.volunteerFormSection.hidden = false;
    elements.admissionNotice.hidden = true;
    elements.admissionFirstChoiceBadge.hidden = true;
    elements.downloadAdmissionStatus.textContent = "";
    elements.firstChoiceDecision.hidden = true;
    elements.firstChoiceDecisionStatus.textContent = "";
    elements.firstChoiceAcceptButton.disabled = false;
    elements.firstChoiceTransferButton.disabled = false;
    elements.firstChoiceResultBanner.hidden = true;
    elements.firstChoiceResultBanner.classList.remove("is-slip");
    elements.firstChoiceStatsTotal.textContent = "拟报考 0 人 · 上岸 0 人";
    elements.firstChoiceStatsStatus.textContent = "一志愿数据每 10 秒自动刷新";
    elements.firstChoiceStatsList.replaceChildren();
    elements.volunteerConfirmButton.disabled = true;
    elements.volunteerConfirmButton.textContent = "确认填报志愿";
    elements.volunteerStatus.textContent = "";
    elements.volunteerSelectionText.textContent = "请选择一所门派。";
    elements.volunteerSchoolList.replaceChildren();

    if (!state.admissionsSchools.length) return;

    const score = Math.floor(Number(attempt.score) || 0);
    const firstChoice =
      state.admissionsSchools.find(
        (school) => school.id === attempt.firstChoiceSchoolId,
      ) || null;
    state.firstChoiceSchool = firstChoice;
    const hasFirstChoice = Boolean(
      firstChoice && String(attempt.firstChoiceSchoolId || "").trim(),
    );
    const firstChoiceEligible = Boolean(
      firstChoice && Number(firstChoice.minScore) <= score,
    );
    if (!hasFirstChoice) {
      elements.firstChoiceDecision.hidden = true;
      elements.firstChoiceResultBanner.hidden = true;
      elements.firstChoiceResultBanner.textContent = "";
      elements.volunteerFormSection.hidden = false;
    }
    if (hasFirstChoice && !firstChoiceEligible) {
      elements.firstChoiceResultBanner.hidden = false;
      elements.firstChoiceResultBanner.classList.add("is-slip");
      elements.firstChoiceResultBanner.textContent =
        "很遗憾，您滑档了。请从下方可填报门派中重新选择志愿。";
    }

    const eligible = state.admissionsSchools
      .filter((school) => Number(school.minScore) <= score)
      .sort(
        (left, right) =>
          Number(right.minScore) - Number(left.minScore) ||
          Number(left.sortOrder) - Number(right.sortOrder),
      );

    elements.volunteerScore.textContent = formatScore(score);
    elements.volunteerEligibleCount.textContent = String(eligible.length);
    renderVolunteerSchoolList(eligible);
    if (hasFirstChoice && firstChoiceEligible && !attempt.firstChoiceDeferred) {
      state.selectedSchoolId = firstChoice.id;
      elements.firstChoiceDecision.hidden = false;
      elements.firstChoiceDecisionText.textContent =
        `您当前分数有${eligible.length}所可以填报的门派，您可选择直接上岸，也可选择调剂去其他门派。`;
      elements.volunteerFormSection.hidden = true;
    } else if (hasFirstChoice && firstChoiceEligible && attempt.firstChoiceDeferred) {
      elements.firstChoiceResultBanner.hidden = false;
      elements.firstChoiceResultBanner.textContent =
        "您已选择调剂，请从下方选择一所可填报门派。";
    }

    if (cloudConfigured()) {
      if (
        attempt.firstChoiceSchoolId &&
        attempt.cloudStatus === "synced"
      ) {
        recordFirstChoice(attempt);
      }
      loadAdmission(attempt);
    } else {
      elements.schoolRankingsStatus.textContent = "当前为本地模式，暂不显示云端门派势力。";
      renderSchoolRankings([]);
      renderFirstChoiceStats([]);
    }
  }

  function renderVolunteerSchoolList(schools) {
    elements.volunteerSchoolList.replaceChildren();
    for (const school of schools) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "volunteer-school-card";
      button.dataset.schoolId = school.id;
      button.setAttribute("aria-pressed", "false");

      const tier = document.createElement("span");
      tier.className = "volunteer-school-tier";
      tier.textContent = `${school.tier} · 分数线 ${school.minScore} 分`;

      const name = document.createElement("strong");
      name.className = "volunteer-school-name";
      name.textContent = school.name;

      const tenet = document.createElement("span");
      tenet.className = "volunteer-school-detail";
      tenet.textContent = `教学宗旨：${school.tenet}`;

      const slogan = document.createElement("span");
      slogan.className = "volunteer-school-detail";
      slogan.textContent = `招生简章：${school.slogan}`;

      button.append(tier, name, tenet, slogan);
      button.addEventListener("click", () => selectVolunteerSchool(school.id));
      elements.volunteerSchoolList.append(button);
    }
  }

  function selectVolunteerSchool(schoolId) {
    if (state.admission || state.admissionRequesting) return;
    const school = state.admissionsSchools.find((item) => item.id === schoolId);
    if (!school) return;
    state.selectedSchoolId = schoolId;
    for (const button of elements.volunteerSchoolList.querySelectorAll(
      ".volunteer-school-card",
    )) {
      const selected = button.dataset.schoolId === schoolId;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    elements.volunteerSelectionText.textContent = `已选择：${school.name}`;
    elements.volunteerConfirmButton.disabled = false;
    elements.volunteerStatus.textContent = "";
  }

  async function loadAdmission(attempt) {
    if (!cloudConfigured() || !attempt?.attemptId || state.admissionChecking) return;
    state.admissionChecking = true;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_get_admission`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p_attempt_id: attempt.attemptId }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      if (data.admission) {
        showAdmission(attempt, data.admission, {
          firstChoice: data.admission.school_id === state.firstChoiceSchool?.id,
        });
        return;
      }
    } catch (error) {
      console.warn("Admission lookup unavailable", error);
      elements.volunteerStatus.textContent = "云端志愿填报服务尚未开启，请联系发布人。";
    } finally {
      state.admissionChecking = false;
    }
  }

  async function submitAdmission(attempt, { firstChoice = false } = {}) {
    if (
      !cloudConfigured() ||
      !attempt?.attemptId ||
      !state.selectedSchoolId ||
      state.admission ||
      state.admissionRequesting
    ) {
      return false;
    }

    let succeeded = false;
    state.admissionRequesting = true;
    elements.volunteerConfirmButton.disabled = true;
    elements.volunteerConfirmButton.textContent = "正在填报…";
    elements.volunteerStatus.textContent = "正在确认录取结果…";
    const config = window.__EXAM_SUPABASE__;

    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_submit_admission`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_attempt_id: attempt.attemptId,
            p_school_id: state.selectedSchoolId,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      if (data.admission) {
        showAdmission(attempt, data.admission, {
          firstChoice:
            firstChoice ||
            data.admission.school_id === state.firstChoiceSchool?.id,
        });
        succeeded = true;
      }
      if (!data.ok && !data.admission) {
        elements.volunteerStatus.textContent = data.message || "志愿填报失败，请稍后重试。";
      } else if (data.ok) {
        succeeded = true;
        elements.volunteerStatus.textContent = "志愿填报成功。";
        loadSchoolRankings();
        loadFirstChoiceStats();
      }
    } catch (error) {
      elements.volunteerStatus.textContent =
        error instanceof Error && error.message
          ? `填报失败：${error.message}`
          : "志愿填报服务暂时不可用，请稍后重试。";
    } finally {
      state.admissionRequesting = false;
      if (!state.admission) {
        elements.volunteerConfirmButton.disabled = false;
        elements.volunteerConfirmButton.textContent = "确认填报志愿";
      }
    }
    return succeeded;
  }

  async function acceptFirstChoiceAdmission(attempt) {
    const firstChoice = state.firstChoiceSchool;
    if (!firstChoice || state.admissionRequesting) return;
    state.selectedSchoolId = firstChoice.id;
    elements.firstChoiceAcceptButton.disabled = true;
    elements.firstChoiceTransferButton.disabled = true;
    elements.firstChoiceDecisionStatus.textContent = "正在办理一志愿录取…";
    const succeeded = await submitAdmission(attempt, { firstChoice: true });
    if (!succeeded && !state.admission) {
      elements.firstChoiceAcceptButton.disabled = false;
      elements.firstChoiceTransferButton.disabled = false;
      elements.firstChoiceDecisionStatus.textContent =
        "一志愿录取办理失败，请稍后重试。";
    }
  }

  async function transferFirstChoice(attempt) {
    if (state.admissionRequesting) return;
    attempt.firstChoiceDeferred = true;
    attempt.updatedAt = Date.now();
    await writeAttempt(attempt);
    elements.firstChoiceDecision.hidden = true;
    elements.volunteerFormSection.hidden = false;
    elements.firstChoiceResultBanner.hidden = false;
    elements.firstChoiceResultBanner.textContent =
      "您已选择调剂，请从下方选择一所可填报门派。";
    state.selectedSchoolId = "";
    elements.volunteerConfirmButton.disabled = true;
    elements.volunteerSelectionText.textContent = "请选择一所门派。";
  }

  function showAdmission(attempt, admission, { firstChoice = false } = {}) {
    state.admission = admission;
    state.admissionFromFirstChoice =
      firstChoice || admission.school_id === state.firstChoiceSchool?.id;
    state.selectedSchoolId = admission.school_id;
    elements.firstChoiceResultBanner.hidden = true;
    elements.firstChoiceDecision.hidden = true;
    elements.volunteerFormSection.hidden = true;
    elements.admissionNotice.hidden = false;
    elements.admissionFirstChoiceBadge.hidden = !state.admissionFromFirstChoice;
    elements.downloadAdmissionStatus.textContent = "";
    const isXianmeng =
      admission.school_id === "xianmeng" || admission.school_name === "仙盟盟主";
    elements.admissionGreeting.textContent = isXianmeng
      ? `恭喜籼米${attempt.nickname}当选仙盟盟主！`
      : `恭喜籼米${attempt.nickname}被${admission.school_name}录取了！`;
    elements.admissionSchoolName.textContent = admission.school_name;
    elements.admissionSchoolTenet.textContent = `教学宗旨：${admission.school_tenet}`;
    elements.admissionSchoolSlogan.textContent = `招生简章：${admission.school_slogan}`;
    highlightAdmittedSchool();
  }

  async function downloadAdmissionNotice() {
    const attempt = state.attempt;
    const admission = state.admission;
    if (!attempt || !admission) {
      elements.downloadAdmissionStatus.textContent = "请先完成录取，再下载录取通知书。";
      return;
    }

    elements.downloadAdmissionButton.disabled = true;
    elements.downloadAdmissionStatus.textContent = "正在生成录取通知书图片…";
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const blob = await renderAdmissionNoticeImage(attempt, admission);
      const safeNickname = sanitizeFileNamePart(attempt.nickname);
      const safeSchool = sanitizeFileNamePart(admission.school_name);
      const filename = `录取通知书_${safeNickname}_${safeSchool}.png`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      elements.downloadAdmissionStatus.textContent =
        "录取通知书图片已生成，请在下载文件中查看。";
    } catch (error) {
      console.error(error);
      elements.downloadAdmissionStatus.textContent = "图片生成失败，请稍后重试。";
    } finally {
      elements.downloadAdmissionButton.disabled = false;
    }
  }

  function sanitizeFileNamePart(value) {
    return String(value || "籼米")
      .replace(/[\\/:*?"<>|]/g, "_")
      .trim()
      .slice(0, 28);
  }

  async function renderAdmissionNoticeImage(attempt, admission) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1600;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");

    const background = context.createLinearGradient(0, 0, 1200, 1600);
    background.addColorStop(0, "#fbf0cf");
    background.addColorStop(0.55, "#f3dca7");
    background.addColorStop(1, "#e9c98a");
    context.fillStyle = background;
    context.fillRect(0, 0, 1200, 1600);

    context.save();
    context.globalAlpha = 0.08;
    context.strokeStyle = "#8d3028";
    context.lineWidth = 2;
    for (let offset = -1600; offset < 1800; offset += 86) {
      context.beginPath();
      context.moveTo(offset, 0);
      context.lineTo(offset + 1600, 1600);
      context.stroke();
    }
    context.restore();

    context.strokeStyle = "#8d3028";
    context.lineWidth = 12;
    context.strokeRect(42, 42, 1116, 1516);
    context.strokeStyle = "#b7883c";
    context.lineWidth = 3;
    context.strokeRect(68, 68, 1064, 1464);

    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillStyle = "#7b2c25";
    context.font = '700 34px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("仙学教育考试院", 600, 145);

    context.fillStyle = "#2d211a";
    context.font = '700 86px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("录取通知书", 600, 260);

    context.strokeStyle = "rgba(140, 77, 39, 0.45)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(250, 305);
    context.lineTo(950, 305);
    context.stroke();

    let y = 390;
    if (state.admissionFromFirstChoice) {
      context.fillStyle = "#b78332";
      context.fillRect(420, 334, 360, 68);
      context.strokeStyle = "#7d5a21";
      context.lineWidth = 2;
      context.strokeRect(420, 334, 360, 68);
      context.fillStyle = "#74271f";
      context.font = '700 39px "Songti SC", "STSong", "SimSun", serif';
      context.fillText("一志愿上岸！", 600, 382);
      y = 455;
    }

    const greetingLine = `恭喜籼米 ${attempt.nickname}`;
    drawFittedCanvasText(
      context,
      greetingLine,
      600,
      y,
      900,
      56,
      38,
      "700",
      "#38291f",
    );
    const isXianmeng =
      admission.school_id === "xianmeng" || admission.school_name === "仙盟盟主";
    const admissionLine = isXianmeng
      ? "当选仙盟盟主！"
      : `被 ${admission.school_name} 录取了！`;
    drawFittedCanvasText(
      context,
      admissionLine,
      600,
      y + 96,
      960,
      68,
      42,
      "700",
      "#8d3028",
    );
    y += 155;

    context.strokeStyle = "rgba(140, 77, 39, 0.3)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(185, y);
    context.lineTo(1015, y);
    context.stroke();
    y += 65;

    const scoreCardX = 300;
    const scoreCardY = y;
    const scoreCardWidth = 600;
    const scoreCardHeight = 174;
    context.save();
    context.beginPath();
    traceRoundedRect(
      context,
      scoreCardX,
      scoreCardY,
      scoreCardWidth,
      scoreCardHeight,
      18,
    );
    context.fillStyle = "#fff8df";
    context.fill();
    context.strokeStyle = "#9d382f";
    context.lineWidth = 4;
    context.stroke();
    context.beginPath();
    traceRoundedRect(
      context,
      scoreCardX + 10,
      scoreCardY + 10,
      scoreCardWidth - 20,
      scoreCardHeight - 20,
      12,
    );
    context.strokeStyle = "#c49a57";
    context.lineWidth = 2;
    context.stroke();
    context.restore();

    const scoreCenterX = scoreCardX + scoreCardWidth / 2;
    context.textAlign = "center";
    context.fillStyle = "#8a3028";
    context.font = '700 25px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("本次考试成绩 · 满分 100", scoreCenterX, scoreCardY + 44);

    const scoreText = formatScore(attempt.score);
    context.font = '700 90px "Songti SC", "STSong", "SimSun", serif';
    const scoreWidth = context.measureText(scoreText).width;
    context.font = '700 31px "Songti SC", "STSong", "SimSun", serif';
    const scoreSuffix = "分";
    const suffixWidth = context.measureText(scoreSuffix).width;
    const scoreTotalWidth = scoreWidth + 14 + suffixWidth;
    const scoreStartX = scoreCenterX - scoreTotalWidth / 2;
    context.textAlign = "left";
    context.font = '700 90px "Songti SC", "STSong", "SimSun", serif';
    context.fillStyle = "#842a24";
    context.fillText(scoreText, scoreStartX, scoreCardY + 140);
    context.font = '700 31px "Songti SC", "STSong", "SimSun", serif';
    context.fillStyle = "#8a3028";
    context.fillText(
      scoreSuffix,
      scoreStartX + scoreWidth + 14,
      scoreCardY + 139,
    );
    context.textAlign = "center";
    y = scoreCardY + scoreCardHeight + 46;

    context.fillStyle = "#8a3028";
    context.font = '700 28px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("教 学 宗 旨", 600, y);
    y += 56;
    const tenetLines = wrapCanvasText(
      context,
      admission.school_tenet,
      900,
      '600 38px "Songti SC", "STSong", "SimSun", serif',
    );
    context.fillStyle = "#3f3025";
    context.font = '600 38px "Songti SC", "STSong", "SimSun", serif';
    for (const line of tenetLines) {
      context.fillText(line, 600, y);
      y += 55;
    }

    y += 28;
    context.fillStyle = "#8a3028";
    context.font = '700 28px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("招 生 简 章", 600, y);
    y += 56;
    const sloganLines = wrapCanvasText(
      context,
      admission.school_slogan,
      930,
      '600 35px "Songti SC", "STSong", "SimSun", serif',
    );
    context.fillStyle = "#4a392b";
    context.font = '600 35px "Songti SC", "STSong", "SimSun", serif';
    for (const line of sloganLines) {
      context.fillText(line, 600, y);
      y += 52;
    }

    const infoY = Math.max(1290, Math.min(1350, y + 65));
    context.textAlign = "right";
    context.fillStyle = "#5d4633";
    context.font = '600 28px "Songti SC", "STSong", "SimSun", serif';
    context.fillText(
      `所属地域：${provinceLabel(attempt.province)}`,
      1090,
      infoY,
    );
    context.fillText(
      `考试时间：${formatDateTime(new Date(attempt.completedAt || Date.now()).toISOString())}`,
      1090,
      infoY + 52,
    );
    context.textAlign = "center";
    context.fillStyle = "#7a6550";
    context.font = '500 22px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("全国籼米统一招生考试", 600, 1515);

    context.save();
    context.translate(960, 1365);
    context.textAlign = "center";
    context.rotate(-0.12);
    context.globalAlpha = 0.72;
    context.strokeStyle = "#9d382f";
    context.lineWidth = 7;
    context.beginPath();
    context.arc(0, 0, 104, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, 90, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#9d382f";
    context.font = '700 30px "Songti SC", "STSong", "SimSun", serif';
    context.fillText("仙学", 0, -4);
    context.fillText("考试院", 0, 34);
    context.restore();

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Unable to create PNG"));
      }, "image/png");
    });
  }

  function traceRoundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function drawFittedCanvasText(
    context,
    text,
    x,
    y,
    maxWidth,
    startSize,
    minSize,
    weight,
    color,
  ) {
    let size = startSize;
    do {
      context.font = `${weight} ${size}px "Songti SC", "STSong", "SimSun", serif`;
      if (context.measureText(text).width <= maxWidth) break;
      size -= 2;
    } while (size > minSize);
    context.fillStyle = color;
    context.fillText(text, x, y);
  }

  function wrapCanvasText(context, text, maxWidth, font) {
    context.font = font;
    const lines = [];
    let current = "";
    for (const character of String(text || "")) {
      const candidate = current + character;
      if (current && context.measureText(candidate).width > maxWidth) {
        lines.push(current);
        current = character;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  async function loadSchoolRankings() {
    if (!cloudConfigured()) return;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_school_rankings`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: "{}",
        },
      );
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      renderSchoolRankings(data.entries || [], Number(data.total_admitted) || 0);
      elements.schoolRankingsStatus.textContent = "录取人数每 10 秒自动刷新";
    } catch (error) {
      console.warn("School rankings unavailable", error);
      renderSchoolRankings([]);
      elements.schoolRankingsStatus.textContent = "门派势力榜暂时无法读取。";
    }
  }

  function renderSchoolRankings(entries, totalAdmitted = 0) {
    const source = entries.length
      ? [...entries]
      : [...state.admissionsSchools]
          .sort(
            (left, right) =>
              Number(right.minScore) - Number(left.minScore) ||
              Number(left.sortOrder) - Number(right.sortOrder),
          )
          .map((school) => ({ ...school, admitted_count: 0, rank: 0 }));
    const maxCount = Math.max(1, ...source.map((entry) => Number(entry.admitted_count) || 0));
    const total = entries.length
      ? totalAdmitted
      : source.reduce((sum, entry) => sum + (Number(entry.admitted_count) || 0), 0);

    elements.schoolRankingsTotal.textContent = `已录取 ${total} 人`;
    elements.schoolRankingsList.replaceChildren();

    for (const entry of source) {
      const count = Number(entry.admitted_count) || 0;
      const row = document.createElement("div");
      row.className = "school-ranking-row";
      row.dataset.schoolId = entry.id;
      if (count === 0) row.classList.add("is-empty");

      const rank = document.createElement("span");
      rank.className = "school-ranking-rank";
      rank.textContent = count > 0 ? `#${entry.rank}` : "—";

      const info = document.createElement("div");
      info.className = "school-ranking-info";
      const name = document.createElement("strong");
      name.textContent = entry.name;
      const threshold = document.createElement("small");
      const minScore = Number(entry.min_score ?? entry.minScore ?? 0);
      threshold.textContent = `${entry.tier} · 分数线 ${minScore} 分`;
      info.append(name, threshold);

      const metric = document.createElement("span");
      metric.className = "school-ranking-count";
      metric.textContent = `${count} 人`;

      const bar = document.createElement("span");
      bar.className = "school-ranking-bar";
      bar.setAttribute("aria-hidden", "true");
      const fill = document.createElement("i");
      fill.style.width = `${count > 0 ? Math.max(8, (count / maxCount) * 100) : 0}%`;
      bar.append(fill);

      row.append(rank, info, metric, bar);
      elements.schoolRankingsList.append(row);
    }
    highlightAdmittedSchool();
  }

  function highlightAdmittedSchool() {
    const admittedId = state.admission?.school_id || "";
    for (const row of elements.schoolRankingsList.querySelectorAll(
      ".school-ranking-row",
    )) {
      row.classList.toggle("is-me", row.dataset.schoolId === admittedId);
    }
  }

  async function recordFirstChoice(attempt) {
    if (
      !cloudConfigured() ||
      !attempt?.attemptId ||
      !attempt.firstChoiceSchoolId ||
      state.firstChoiceRecording
    ) {
      return false;
    }
    state.firstChoiceRecording = true;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_record_first_choice`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_attempt_id: attempt.attemptId,
            p_school_id: attempt.firstChoiceSchoolId,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      attempt.firstChoiceRecorded = true;
      attempt.updatedAt = Date.now();
      await writeAttempt(attempt);
      loadFirstChoiceStats();
      return true;
    } catch (error) {
      console.warn("Unable to record first choice", error);
      return false;
    } finally {
      state.firstChoiceRecording = false;
    }
  }

  async function loadFirstChoiceStats() {
    if (!cloudConfigured()) return;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_first_choice_stats`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: "{}",
        },
      );
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      renderFirstChoiceStats(
        data.entries || [],
        Number(data.total_first_choices) || 0,
        Number(data.total_admitted) || 0,
      );
      elements.firstChoiceStatsStatus.textContent = "一志愿数据每 10 秒自动刷新";
    } catch (error) {
      console.warn("First-choice statistics unavailable", error);
      renderFirstChoiceStats([]);
      elements.firstChoiceStatsStatus.textContent = "一志愿统计暂时无法读取。";
    }
  }

  function renderFirstChoiceStats(
    entries,
    totalFirstChoices = 0,
    totalAdmitted = 0,
  ) {
    const source = entries.length
      ? [...entries]
      : [...state.admissionsSchools]
          .sort(
            (left, right) =>
              Number(right.minScore) - Number(left.minScore) ||
              Number(left.sortOrder) - Number(right.sortOrder),
          )
          .map((school) => ({
            ...school,
            first_choice_count: 0,
            admitted_count: 0,
            success_rate: 0,
            rank: 0,
          }));
    const firstChoices = entries.length
      ? totalFirstChoices
      : source.reduce(
          (sum, entry) => sum + (Number(entry.first_choice_count) || 0),
          0,
        );
    const admitted = entries.length
      ? totalAdmitted
      : source.reduce(
          (sum, entry) => sum + (Number(entry.admitted_count) || 0),
          0,
        );

    elements.firstChoiceStatsTotal.textContent =
      `拟报考 ${firstChoices} 人 · 上岸 ${admitted} 人`;
    elements.firstChoiceStatsList.replaceChildren();

    for (const entry of source) {
      const count = Number(entry.first_choice_count) || 0;
      const admittedCount = Number(entry.admitted_count) || 0;
      const successRate = entries.length
        ? Number(entry.success_rate) || 0
        : count > 0
          ? (admittedCount * 100) / count
          : 0;
      const row = document.createElement("div");
      row.className = "first-choice-stat-row";
      row.dataset.schoolId = entry.id;
      if (count === 0) row.classList.add("is-empty");
      if (entry.id === state.firstChoiceSchool?.id) row.classList.add("is-me");

      const rank = document.createElement("span");
      rank.className = "first-choice-stat-rank";
      rank.textContent = count > 0 ? `#${entry.rank || 1}` : "—";

      const school = document.createElement("div");
      school.className = "first-choice-stat-school";
      const name = document.createElement("strong");
      name.textContent = entry.name;
      const threshold = document.createElement("small");
      const minScore = Number(entry.min_score ?? entry.minScore ?? 0);
      threshold.textContent = `${entry.tier} · 分数线 ${minScore} 分`;
      school.append(name, threshold);

      const metrics = document.createElement("div");
      metrics.className = "first-choice-stat-metrics";
      metrics.append(
        createFirstChoiceMetric("拟报考", `${count} 人`),
        createFirstChoiceMetric("上岸人数", `${admittedCount} 人`),
        createFirstChoiceMetric(
          "上岸率",
          `${successRate.toFixed(1).replace(/\.0$/, "")}%`,
          true,
        ),
      );

      row.append(rank, school, metrics);
      elements.firstChoiceStatsList.append(row);
    }
  }

  function createFirstChoiceMetric(label, value, isRate = false) {
    const metric = document.createElement("div");
    metric.className = "first-choice-stat-metric";
    if (isRate) metric.classList.add("is-rate");
    const labelNode = document.createElement("span");
    labelNode.textContent = label;
    const valueNode = document.createElement("strong");
    valueNode.textContent = value;
    metric.append(labelNode, valueNode);
    return metric;
  }

  function renderAnswerReview(attempt) {
    const items = Array.isArray(attempt.reviewItems) ? attempt.reviewItems : [];
    elements.answerReview.hidden = items.length === 0;
    if (!items.length) return;

    for (const button of elements.reviewFilters) {
      const active = button.dataset.reviewFilter === state.reviewFilter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }

    const filtered = items.filter((item) => {
      if (state.reviewFilter === "wrong") return !item.isCorrect && Boolean(item.selected);
      if (state.reviewFilter === "unanswered") return !item.selected;
      return true;
    });

    elements.answerReviewList.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "review-empty";
      empty.textContent = "当前筛选条件下没有题目。";
      elements.answerReviewList.append(empty);
      return;
    }

    for (const item of filtered) {
      const card = document.createElement("article");
      card.className = "review-card";
      card.classList.add(item.isCorrect ? "is-correct" : "is-wrong");
      if (!item.selected) card.classList.add("is-unanswered");

      const top = document.createElement("div");
      top.className = "review-card-top";
      const numbering = document.createElement("div");
      numbering.className = "review-numbering";
      const number = document.createElement("span");
      number.className = "review-number";
      number.textContent = `第 ${item.number} 题`;
      const section = document.createElement("span");
      section.className = "review-section";
      section.textContent = `【${item.sourceSheet}】`;
      numbering.append(number, section);

      const status = document.createElement("span");
      status.className = "review-status";
      status.textContent = item.isCorrect
        ? "回答正确"
        : item.selected
          ? "回答错误"
          : "未作答";
      top.append(numbering, status);

      const prompt = document.createElement("h3");
      prompt.textContent = item.prompt;
      const setter = document.createElement("p");
      setter.className = "review-setter";
      setter.textContent = item.setter ? `出题人：${item.setter}` : "";

      const answerLine = document.createElement("p");
      answerLine.className = "review-answer-line";
      answerLine.textContent =
        `你的答案：${answerDescription(item, item.selected)}　` +
        `正确答案：${answerDescription(item, item.correctAnswer)}`;

      const options = document.createElement("div");
      options.className = "review-options";
      for (const option of item.options) {
        const optionRow = document.createElement("div");
        optionRow.className = "review-option";
        const isCorrectOption = option.key === item.correctAnswer;
        const isSelected = option.key === item.selected;
        if (isCorrectOption) optionRow.classList.add("is-correct-option");
        if (isSelected && !isCorrectOption) optionRow.classList.add("is-wrong-option");

        const key = document.createElement("strong");
        key.textContent = option.key;
        const text = document.createElement("span");
        text.textContent = option.text;
        optionRow.append(key, text);

        if (isCorrectOption) {
          const badge = document.createElement("em");
          badge.textContent = "正确答案";
          optionRow.append(badge);
        }
        if (isSelected) {
          const badge = document.createElement("em");
          badge.className = "selected-badge";
          badge.textContent = "你的选择";
          optionRow.append(badge);
        }
        options.append(optionRow);
      }

      card.append(top, prompt, setter, answerLine, options);
      elements.answerReviewList.append(card);
    }
  }

  function answerDescription(item, key) {
    if (!key) return "未作答";
    const option = item.options.find((candidate) => candidate.key === key);
    return `${key}. ${option?.text || ""}`;
  }

  function startLeaderboard(attempt) {
    stopLeaderboardRefresh();
    if (!cloudConfigured()) return;

    loadLeaderboard(attempt);
    loadProvinceStats(attempt);
    loadSchoolRankings();
    loadFirstChoiceStats();
    state.leaderboardInterval = window.setInterval(() => {
      if (!elements.resultView.hidden) {
        loadLeaderboard(attempt);
        loadProvinceStats(attempt);
        loadSchoolRankings();
        loadFirstChoiceStats();
      }
    }, 10000);
  }

  function stopLeaderboardRefresh() {
    window.clearInterval(state.leaderboardInterval);
    state.leaderboardInterval = null;
  }

  async function loadLeaderboard(attempt) {
    if (!cloudConfigured() || !attempt?.nickname) return;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_leaderboard`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_nickname: attempt.nickname,
            p_limit: 20,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      renderLeaderboard(data, attempt);
    } catch (error) {
      elements.leaderboardMyRank.textContent = "暂不可用";
      elements.leaderboardStatus.textContent =
        `实时排行榜尚未启用：${error?.message || "请稍后重试"}`;
      elements.leaderboardList.replaceChildren();
    }
  }

  function renderLeaderboard(data, attempt) {
    const total = Number(data.total_participants) || 0;
    const myRank = Number(data.my_rank);
    elements.leaderboardMyRank.textContent = Number.isFinite(myRank)
      ? `第 ${myRank} 名 / 共 ${total} 人`
      : `共 ${total} 人`;
    elements.leaderboardStatus.textContent = "排行榜每 10 秒自动刷新";
    elements.leaderboardList.replaceChildren();

    const entries = Array.isArray(data.entries) ? data.entries : [];
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "leaderboard-empty";
      empty.textContent = "暂时还没有排行记录。";
      elements.leaderboardList.append(empty);
      return;
    }

    for (const entry of entries) {
      const row = document.createElement("div");
      row.className = "leaderboard-row";
      if (
        normalizeNickname(entry.nickname) ===
        normalizeNickname(attempt.nickname)
      ) {
        row.classList.add("is-me");
      }

      const rank = document.createElement("strong");
      rank.className = "leaderboard-rank";
      rank.textContent = String(entry.rank);
      const nickname = document.createElement("span");
      nickname.className = "leaderboard-nickname";
      nickname.textContent = entry.nickname;
      const score = document.createElement("b");
      score.className = "leaderboard-score";
      score.textContent = `${formatScore(entry.score)} / ${CONFIG.questionCount}`;
      row.append(rank, nickname, score);
      elements.leaderboardList.append(row);
    }
  }

  async function loadProvinceStats(attempt) {
    if (!cloudConfigured() || !attempt?.province) return;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_province_stats`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: "{}",
        }
      );
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      renderProvinceStats(data, attempt);
    } catch (error) {
      elements.provinceMyLabel.textContent = "暂不可用";
      elements.provinceStatsStatus.textContent =
        `省份比拼尚未启用：${error?.message || "请稍后重试"}`;
      elements.provinceStatsList.replaceChildren();
    }
  }

  function renderProvinceStats(data, attempt) {
    elements.provinceMyLabel.textContent =
      `你的所属地域：${provinceLabel(attempt.province)}`;
    elements.provinceStatsStatus.textContent =
      "按答题人数从高到低展示各省份答题情况";
    elements.provinceStatsList.replaceChildren();

    const entries = (Array.isArray(data.entries) ? [...data.entries] : []).sort(
      (left, right) =>
        Number(right.participants) - Number(left.participants) ||
        Number(right.average_score) - Number(left.average_score) ||
        Number(right.highest_score) - Number(left.highest_score) ||
        String(left.province || "").localeCompare(String(right.province || ""), "zh-CN"),
    );
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "leaderboard-empty";
      empty.textContent = "暂时还没有省份答题记录。";
      elements.provinceStatsList.append(empty);
      return;
    }

    entries.forEach((entry, index) => {
      const row = document.createElement("div");
      row.className = "province-stat-row";
      if (entry.province === attempt.province) row.classList.add("is-me");

      const rank = document.createElement("strong");
      rank.className = "province-stat-rank";
      rank.textContent = String(index + 1);
      const name = document.createElement("span");
      name.className = "province-stat-name";
      name.textContent = provinceLabel(entry.province);
      const participants = metricElement("答题人数", `${entry.participants} 人`);
      const average = metricElement("平均分", formatScore(entry.average_score));
      const highest = metricElement("最高分", formatScore(entry.highest_score));
      row.append(rank, name, participants, average, highest);
      elements.provinceStatsList.append(row);
    });
  }

  function metricElement(label, value) {
    const element = document.createElement("span");
    element.className = "province-stat-metric";
    element.append(`${label} `);
    const strong = document.createElement("strong");
    strong.textContent = value;
    element.append(strong);
    return element;
  }

  async function submitFeedback(attempt) {
    if (!cloudConfigured() || !attempt) return;
    const content = elements.feedbackInput.value.trim();
    if (content.length < 2) {
      elements.feedbackStatus.textContent = "请至少填写 2 个字符的反馈内容。";
      elements.feedbackInput.focus();
      return;
    }

    elements.feedbackSubmitButton.disabled = true;
    elements.feedbackSubmitButton.textContent = "正在提交…";
    elements.feedbackStatus.textContent = "";
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_submit_feedback`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_attempt_id: attempt.attemptId,
            p_nickname: attempt.nickname,
            p_province: attempt.province || "散修",
            p_content: content,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      elements.feedbackStatus.textContent = "反馈已提交，感谢你的建议。";
      elements.feedbackInput.value = "";
    } catch (error) {
      elements.feedbackStatus.textContent =
        `提交失败：${error?.message || "请稍后重试"}`;
    } finally {
      elements.feedbackSubmitButton.disabled = false;
      elements.feedbackSubmitButton.textContent = "提交反馈";
    }
  }

  function provinceLabel(province) {
    return !province || province === "散修"
      ? "散修（未填写省份）"
      : String(province);
  }

  async function copyReceipt() {
    const attempt = state.attempt;
    if (!attempt) return;
    const isInvalid = attempt.status === "invalidated";
    const sectionScores = Array.isArray(attempt.sectionScores)
      ? attempt.sectionScores
          .map((item) => `${item.section} ${item.correct}/${item.total}`)
          .join("；")
      : "";
    const text = [
      `${CONFIG.title} · 成绩凭证`,
      `昵称：${attempt.nickname}`,
      `所属地域：${provinceLabel(attempt.province)}`,
      `考试编号：${attempt.attemptId}`,
      `状态：${isInvalid ? "问卷作废（0分）" : "已提交"}`,
      `得分：${isInvalid ? 0 : formatScore(attempt.score)} / ${CONFIG.questionCount}`,
      `答对：${attempt.correctCount} / ${CONFIG.questionCount}`,
      sectionScores ? `各作得分：${sectionScores}` : "",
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
    elements.firstChoiceView.hidden = true;
    elements.examView.hidden = true;
    elements.resultView.hidden = true;
    elements.lockedView.hidden = false;
    elements.lockedTitle.textContent = "考试已在另一个窗口打开";
    elements.lockedMessage.textContent =
      "同一设备不能同时打开两份试卷。请返回正在考试的窗口；关闭其他考试窗口后，也可刷新本页继续。";
    elements.headerStatus.innerHTML = '<span class="status-dot"></span>设备已锁定';
    sendOnlineHeartbeat();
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

    void (async () => {
      try {
        const db = await withTimeout(getAttemptDb(), 600, null);
        if (db) {
          await withTimeout(
            dbPut(db, "attempts", normalized, "current"),
            600,
            undefined,
          );
        }
      } catch (error) {
        console.warn("IndexedDB unavailable", error);
      }
    })();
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
      const stored = await withTimeout(
        (async () => {
          const db = await getAttemptDb();
          return dbGet(db, "attempts", "current");
        })(),
        800,
        null,
      );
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
      screenSwitchCount: attempt.screenSwitchCount,
      status: attempt.status,
      nickname: attempt.nickname,
      nicknameKey: attempt.nicknameKey,
      province: attempt.province,
      firstChoiceSchoolId: attempt.firstChoiceSchoolId || "",
      firstChoiceSchoolName: attempt.firstChoiceSchoolName || "",
      firstChoiceDeferred: Boolean(attempt.firstChoiceDeferred),
      firstChoiceRecorded: Boolean(attempt.firstChoiceRecorded),
      questionIds: attempt.questionIds,
      answers: attempt.answers,
      startedAt: attempt.startedAt,
      deadline: attempt.deadline,
      updatedAt: attempt.updatedAt,
      completedAt: attempt.completedAt,
      score: attempt.score,
      correctCount: attempt.correctCount,
      sectionScores: attempt.sectionScores,
      submitReason: attempt.submitReason,
      cloudStatus: attempt.cloudStatus,
      cloudMessage: attempt.cloudMessage,
    };
  }

  function cloudConfigured() {
    const config = window.__EXAM_SUPABASE__;
    return Boolean(config?.url && config?.anonKey);
  }

  function getOrCreateOnlineClientId() {
    const key = "pal_exam_online_client_v1";
    try {
      const existing = sessionStorage.getItem(key);
      if (existing) return existing;
      const created =
        window.crypto?.randomUUID?.() || createRandomId(24);
      sessionStorage.setItem(key, created);
      return created;
    } catch (error) {
      return createRandomId(24);
    }
  }

  function currentOnlinePageState() {
    if (!elements.firstChoiceView.hidden) return "first_choice";
    if (!elements.examView.hidden) return "exam";
    if (!elements.resultView.hidden) return "result";
    if (!elements.introView.hidden) return "entry";
    return "other";
  }

  function currentOnlineNickname() {
    return (
      state.attempt?.nickname ||
      elements.nickname?.value.trim() ||
      ""
    );
  }

  async function sendOnlineHeartbeat() {
    if (!cloudConfigured()) return;
    const config = window.__EXAM_SUPABASE__;
    try {
      await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_heartbeat`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_client_id: state.onlineClientId,
            p_nickname: currentOnlineNickname(),
            p_page_state: currentOnlinePageState(),
          }),
        },
      );
    } catch (error) {
      // 在线统计不可用时不打断正常考试流程。
    }
  }

  function startOnlinePresence() {
    sendOnlineHeartbeat();
    state.onlineHeartbeatTimer = window.setInterval(() => {
      if (!document.hidden) sendOnlineHeartbeat();
    }, 20000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) sendOnlineHeartbeat();
    });
    window.addEventListener("focus", sendOnlineHeartbeat);
  }

  function cloudStatusLabel(attempt) {
    switch (attempt.cloudStatus) {
      case "synced":
        return "已上传";
      case "duplicate":
        return "服务器已有该昵称记录";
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
        attempt.cloudMessage || "该昵称已有记录，本次未重复上传";
    } else if (attempt.cloudStatus === "failed") {
      elements.cloudStatus.classList.add("is-failed");
      elements.cloudStatusText.textContent =
        `成绩暂未上传：${attempt.cloudMessage || "请联网后重试一次"}`;
      elements.retryUploadButton.hidden = false;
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
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_attempt_id: attempt.attemptId,
          p_nickname: attempt.nickname,
          p_province: attempt.province || "散修",
          p_question_ids: attempt.questionIds,
          p_answers: attempt.answers,
          p_status: attempt.status,
          p_submit_reason: attempt.submitReason || "",
          p_started_at: new Date(attempt.startedAt).toISOString(),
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
        attempt.cloudMessage = result.message || "该昵称已有考试记录";
      } else {
        throw new Error(result?.message || "Supabase did not accept the result");
      }
    } catch (error) {
      console.error("Score upload failed", error);
      attempt.cloudStatus = "failed";
      attempt.cloudMessage = error instanceof Error ? error.message : String(error);
    }

    if (
      ["synced", "duplicate"].includes(attempt.cloudStatus) &&
      attempt.firstChoiceSchoolId
    ) {
      await recordFirstChoice(attempt);
    }

    attempt.updatedAt = Date.now();
    await writeAttempt(attempt);
    if (state.attempt?.attemptId === attempt.attemptId) {
      state.attempt = attempt;
      renderResult(attempt);
    }
  }

  async function unlockBank(nickname, { allowExisting = false } = {}) {
    if (!CONFIG.accessCode) {
      return {
        ok: false,
        message: "考试配置文件缺少 accessCode，请联系发布人。",
      };
    }
    if (!cloudConfigured() || allowExisting) {
      return { ok: true, bank_key: CONFIG.accessCode };
    }

    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_gate_check`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p_nickname: nickname }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      if (!data.ok) {
        let gateDetails = null;
        if (["gate_not_started", "gate_closed"].includes(data.error)) {
          try {
            const gateResponse = await fetch(
              `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/teacher_get_exam_gate`,
              {
                method: "POST",
                headers: {
                  apikey: config.anonKey,
                  Authorization: `Bearer ${config.anonKey}`,
                  "Content-Type": "application/json",
                },
                body: "{}",
              },
            );
            if (gateResponse.ok) gateDetails = await gateResponse.json();
          } catch (gateError) {
            console.warn("Unable to read exam schedule", gateError);
          }
        }
        return {
          ok: false,
          error: data.error || "",
          message: data.message || "考试当前未开放，请联系发布人。",
          open_at: data.open_at || gateDetails?.open_at || null,
          close_at: data.close_at || gateDetails?.close_at || null,
        };
      }
      return {
        ok: true,
        bank_key:
          typeof data.bank_key === "string" && data.bank_key
            ? data.bank_key
            : CONFIG.accessCode,
      };
    } catch (error) {
      console.warn("Exam gate check unavailable", error);
      return {
        ok: false,
        message: "无法连接考场服务器，请检查网络后重试。",
      };
    }
  }

  function formatGateUnavailableMessage(result) {
    if (result?.error === "gate_not_started" && result.open_at) {
      return `本场考试将于${formatGateDateTime(result.open_at)}正式开始。`;
    }
    if (result?.error === "gate_ended" && result.close_at) {
      return `本场考试已于${formatGateDateTime(result.close_at)}结束。`;
    }
    return result?.message || "考试当前未开放，请联系发布人。";
  }

  function formatGateDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getMonth() + 1}月${date.getDate()}日${pad(date.getHours())}：${pad(date.getMinutes())}`;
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
          body: JSON.stringify({ p_nickname: attempt.nickname }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      if (data.banned) {
        state.retakeAllowed = false;
        state.retakeLocked = true;
        const shouldInvalidate =
          attempt.status !== "invalidated" || Number(attempt.score) !== 0;
        if (shouldInvalidate) {
          attempt.status = "invalidated";
          attempt.score = 0;
          attempt.correctCount = 0;
          attempt.submitReason =
            data.invalidated ? "教师已取消成绩并封禁账号。" : "账号已被封禁。";
          attempt.updatedAt = Date.now();
          await writeAttempt(attempt);
          if (state.attempt?.attemptId === attempt.attemptId) {
            state.attempt = attempt;
            renderResult(attempt);
          }
          return false;
        }
        elements.retakePanel.classList.remove("is-allowed");
        elements.retakeMessage.textContent =
          "该账号已被封禁，成绩已取消，不能重考。";
        elements.retakeCheckButton.textContent = "账号已封禁";
        return false;
      }
      state.retakeAllowed = Boolean(data.allowed);
      state.retakeLocked = false;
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
      elements.retakeCheckButton.disabled = state.retakeLocked;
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

    const confirmed = window.confirm(
      "教师已授权一次重考。确认清除本机成绩和上一次志愿录取记录并重新开始吗？",
    );
    if (!confirmed) return;

    elements.retakeCheckButton.disabled = true;
    elements.retakeCheckButton.textContent = "正在重置…";
    const admissionCleared = await clearCloudRetakeAdmission(attempt);
    if (!admissionCleared) {
      elements.retakeMessage.textContent =
        "旧志愿尚未清空，请确认发布人已更新重考清理功能后重试。";
      elements.retakeCheckButton.disabled = false;
      elements.retakeCheckButton.textContent = "重试清理旧志愿";
      return;
    }
    await clearLocalAttempt();
    window.location.replace(window.location.pathname);
  }

  async function clearCloudRetakeAdmission(attempt) {
    if (!cloudConfigured()) return true;
    const config = window.__EXAM_SUPABASE__;
    try {
      const response = await fetch(
        `${String(config.url).replace(/\/+$/, "")}/rest/v1/rpc/exam_consume_retake`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${config.anonKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p_nickname: attempt.nickname }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      state.admission = null;
      state.selectedSchoolId = "";
      return true;
    } catch (error) {
      console.warn("Unable to clear previous admission before retake", error);
      return false;
    }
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
      const db = await withTimeout(getAttemptDb(), 600, null);
      if (db) {
        await withTimeout(
          dbDelete(db, "attempts", "current"),
          600,
          undefined,
        );
      }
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

  function withTimeout(promise, timeoutMs, fallback) {
    let timer = null;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((resolve) => {
        timer = window.setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]).finally(() => window.clearTimeout(timer));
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
      request.onerror = () => {
        state.dbPromise = null;
        reject(request.error);
      };
      request.onblocked = () => {
        state.dbPromise = null;
        reject(new Error("IndexedDB blocked"));
      };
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
      return navigator.locks.request("pal_exam_start_v7", callback);
    }
    return callback();
  }

  function normalizeNickname(value) {
    return String(value || "")
      .normalize("NFKC")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("zh-CN");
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
    return `XJ-${datePart}-${createRandomId(8)}`;
  }

  function isExamActive() {
    return Boolean(
      state.attempt?.status === "active" &&
        state.questions.length &&
        !elements.examView.hidden
    );
  }

  function shouldMonitorScreenSwitch() {
    const mobileUserAgent = /Android|iPhone|iPad|iPod|Mobile/i.test(
      navigator.userAgent,
    );
    const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches;
    return !mobileUserAgent && !coarsePointer;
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
