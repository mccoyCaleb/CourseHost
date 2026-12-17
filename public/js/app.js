(() => {
  "use strict";

  const authForm = document.querySelector("[data-auth-form]");

  function authError(form, message) {
    const error = form.querySelector("[data-auth-error]");
    if (!error) return;
    error.textContent = message;
    error.hidden = false;
  }

  function showVerification(form, email, mode) {
    const fields = form.querySelector("[data-auth-fields]");
    const state = form.querySelector("[data-verification-state]");
    const message = form.querySelector("[data-verification-message]");
    if (!fields || !state || !message) return;
    fields.hidden = true;
    form.querySelector(".auth-divider")?.setAttribute("hidden", "");
    form.querySelector(".auth-social-list")?.setAttribute("hidden", "");
    state.hidden = false;
    state.dataset.email = email;
    message.textContent = mode === "signup"
      ? `If a new account was created for ${email}, a verification link is on its way. Verify your email before logging in.`
      : `The email address ${email} has not been verified. Verify it before logging in. If needed, request another email below.`;
  }

  async function sendAuthRequest(endpoint, payload) {
    const response = await fetch(`/api/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    return { response, result };
  }

  if (authForm) {
    authForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const mode = authForm.dataset.mode;
      const values = new FormData(authForm);
      const email = String(values.get("email") || "").trim().toLowerCase();
      const password = String(values.get("password") || "");
      const button = authForm.querySelector("[data-submit-button]");
      const error = authForm.querySelector("[data-auth-error]");
      if (error) error.hidden = true;
      if (button) {
        button.disabled = true;
        button.textContent = mode === "signup" ? "Creating account..." : "Signing in...";
      }

      try {
        const endpoint = mode === "signup" ? "sign-up/email" : "sign-in/email";
        const payload = {
          email,
          password,
          callbackURL: "/dashboard",
          ...(mode === "signup" ? { name: String(values.get("name") || "").trim() } : {}),
        };
        const { response, result } = await sendAuthRequest(endpoint, payload);
        const authResult = result.data ?? result;
        if (!response.ok || result.error) {
          const code = result.error?.code ?? result.code;
          if (mode === "login" && code === "EMAIL_NOT_VERIFIED") {
            showVerification(authForm, email, "login");
            return;
          }
          authError(authForm, result.error?.message ?? result.message ?? "We couldn't complete that request. Check your details and try again.");
          return;
        }

        if (mode === "signup") {
          showVerification(authForm, email, "signup");
          authForm.querySelector('[name="password"]').value = "";
          return;
        }
        window.location.assign(authResult.url || "/dashboard");
      } catch (requestError) {
        console.error("Authentication request failed", requestError);
        authError(authForm, "We couldn't reach the account service. Please try again.");
      } finally {
        if (button && !authForm.querySelector("[data-auth-fields]")?.hidden) {
          button.disabled = false;
          button.textContent = mode === "signup" ? "Create account →" : "Log in →";
        }
      }
    });

    authForm.querySelector("[data-resend-verification]")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const state = authForm.querySelector("[data-verification-state]");
      const error = authForm.querySelector("[data-verification-error]");
      const notice = authForm.querySelector("[data-verification-notice]");
      if (error) error.hidden = true;
      if (notice) notice.hidden = true;
      button.disabled = true;
      button.textContent = "Sending...";
      try {
        const { response, result } = await sendAuthRequest("send-verification-email", {
          email: state.dataset.email,
          callbackURL: "/dashboard",
        });
        if (!response.ok || result.error) {
          if (error) {
            error.textContent = result.error?.message ?? "We couldn't resend the verification email. Please try again.";
            error.hidden = false;
          }
          return;
        }
        if (notice) {
          notice.textContent = "If the account is eligible, a new verification email is on its way.";
          notice.hidden = false;
        }
      } catch (requestError) {
        console.error("Verification email request failed", requestError);
        if (error) {
          error.textContent = "We couldn't reach the account service. Please try again.";
          error.hidden = false;
        }
      } finally {
        button.disabled = false;
        button.textContent = "Resend verification email";
      }
    });

    authForm.querySelector("[data-google-sign-in]")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const error = authForm.querySelector("[data-auth-error]");
      if (error) error.hidden = true;
      button.disabled = true;
      button.textContent = "Connecting...";
      try {
        const { response, result } = await sendAuthRequest("sign-in/social", {
          provider: "google",
          callbackURL: "/dashboard",
        });
        const authResult = result.data ?? result;
        if (!response.ok || result.error || !authResult.url) {
          authError(authForm, result.error?.message ?? "We couldn't start Google sign-in. Please try again.");
          button.disabled = false;
          button.textContent = "Continue with Google";
          return;
        }
        window.location.assign(authResult.url);
      } catch (requestError) {
        console.error("Google sign-in request failed", requestError);
        authError(authForm, "We couldn't reach the account service. Please try again.");
        button.disabled = false;
        button.textContent = "Continue with Google";
      }
    });
  }

  document.querySelectorAll("[data-sign-out]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const response = await fetch("/api/auth/sign-out", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!response.ok) throw new Error(`Sign-out returned ${response.status}.`);
        window.location.assign("/");
      } catch (error) {
        console.error("Sign-out request failed", error);
        button.disabled = false;
        window.alert("We couldn't sign you out. Please check your connection and try again.");
      }
    });
  });

  document.querySelectorAll("form[data-confirm]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
  });

  document.querySelectorAll("[data-course-form]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const error = form.querySelector("[data-course-error]");
      const button = form.querySelector("[data-course-submit]");
      if (error) error.hidden = true;
      if (button instanceof HTMLButtonElement) {
        button.disabled = true;
        button.textContent = "Preparing your course…";
      }
      const formData = new FormData(form);
      const body = Object.fromEntries(formData.entries());
      body.activities = formData.getAll("activities");
      body.researchEnabled = formData.has("researchEnabled");
      try {
        const response = await fetch("/api/courses/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not start course generation.");
        const destination = new URL(result.url, window.location.origin);
        if (destination.origin !== window.location.origin) throw new Error("The generated course link was invalid.");
        window.location.assign(destination.href);
      } catch (requestError) {
        if (error) {
          error.textContent = requestError instanceof Error ? requestError.message : "Could not start course generation.";
          error.hidden = false;
        }
        if (button instanceof HTMLButtonElement) {
          button.disabled = false;
          button.textContent = "Build my course";
        }
      }
    });
  });

  document.querySelectorAll("[data-course-retry]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const courseId = form.dataset.courseId;
      const button = form.querySelector('button[type="submit"]');
      const error = form.querySelector("[data-course-retry-error]");
      if (!courseId || !(button instanceof HTMLButtonElement)) return;
      if (error) {
        error.textContent = "";
        error.hidden = true;
      }
      button.disabled = true;
      button.textContent = "Retrying…";
      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/retry`, {
          method: "POST",
          headers: { Accept: "application/json" },
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not retry this course.");
        const destination = new URL(result.url, window.location.origin);
        if (destination.origin !== window.location.origin) throw new Error("The course link was invalid.");
        window.location.assign(destination.href);
      } catch (requestError) {
        if (error) {
          error.textContent = requestError instanceof Error ? requestError.message : "Could not retry this course.";
          error.hidden = false;
        }
        button.disabled = false;
        button.textContent = form.closest(".course-failure-panel") ? "Retry generation" : "Retry course";
      }
    });
  });

  document.querySelectorAll("[data-course-status]").forEach((status) => {
    const statusUrl = status.dataset.statusUrl;
    if (!statusUrl) return;
    const stage = status.querySelector("[data-course-stage]");
    const progressBar = status.querySelector("[data-course-progress-bar]");
    const progressValue = status.querySelector("[data-course-progress-value]");
    const researchStage = document.querySelector("[data-research-stage]");
    const researchStatus = document.querySelector("[data-research-status]");
    const researchProgressBar = document.querySelector("[data-research-progress-bar]");
    const researchProgressValue = document.querySelector("[data-research-progress-value]");
    const researchSourceCount = document.querySelector("[data-research-source-count]");
    const writingStatus = document.querySelector("[data-writing-status]");
    const writingProgressBar = document.querySelector("[data-writing-progress-bar]");
    const writingProgressValue = document.querySelector("[data-writing-progress-value]");
    const generatedLessonCount = document.querySelector("[data-generated-lesson-count]");
    const poll = async () => {
      try {
        const response = await fetch(statusUrl, { headers: { Accept: "application/json" } });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not check course generation status.");
        if (stage && result.generationStage) stage.textContent = result.generationStage;
        if (progressBar) progressBar.style.width = `${Math.max(0, Math.min(100, Number(result.generationProgress) || 0))}%`;
        if (progressValue) progressValue.textContent = String(Math.max(0, Math.min(100, Number(result.generationProgress) || 0)));
        const researchProgress = Math.max(0, Math.min(100, Number(result.researchProgress) || 0));
        const writingProgress = Math.max(0, Math.min(100, Number(result.writingProgress) || 0));
        if (researchStage && result.researchStage) researchStage.textContent = result.researchStage;
        if (researchStatus) researchStatus.textContent = result.researchStatus === "ready" ? "Research complete"
          : result.researchStatus === "partial" ? "Some sources unavailable"
            : result.researchStatus === "disabled" ? "Research turned off" : "Gathering sources";
        if (researchProgressBar) researchProgressBar.style.width = `${researchProgress}%`;
        if (researchProgressValue) researchProgressValue.textContent = String(researchProgress);
        if (researchSourceCount) researchSourceCount.textContent = String(Math.max(0, Number(result.researchSourceCount) || 0));
        if (writingStatus && result.generationStage) writingStatus.textContent = result.generationStage;
        if (writingProgressBar) writingProgressBar.style.width = `${writingProgress}%`;
        if (writingProgressValue) writingProgressValue.textContent = String(writingProgress);
        if (generatedLessonCount) generatedLessonCount.textContent = String(Math.max(0, Number(result.lessonCount) || 0));
        if (result.generationStatus === "ready") {
          window.location.reload();
          return;
        }
        if (result.generationStatus === "failed") {
          window.location.reload();
          return;
        }
        window.setTimeout(poll, 2500);
      } catch (requestError) {
        if (stage) stage.textContent = requestError instanceof Error ? requestError.message : "Status check failed; retrying…";
        window.setTimeout(poll, 5000);
      }
    };
    window.setTimeout(poll, 1500);
  });

  document.querySelectorAll("[data-mark-complete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const feedback = document.querySelector("[data-course-progress-feedback]");
      button.disabled = true;
      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(button.dataset.courseId || "")}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lessonId: button.dataset.lessonId, completed: true }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not save your progress.");
        button.textContent = "Completed ✓";
        if (feedback) feedback.textContent = "Progress saved.";
        window.setTimeout(() => window.location.reload(), 600);
      } catch (requestError) {
        if (feedback) feedback.textContent = requestError instanceof Error ? requestError.message : "Could not save your progress.";
        button.disabled = false;
      }
    });
  });

  document.querySelectorAll("[data-check-quiz]").forEach((button) => {
    button.addEventListener("click", async () => {
      const quiz = button.closest("[data-course-quiz]");
      if (!quiz) return;
      const questions = [...quiz.querySelectorAll("[data-answer-index]")];
      let answered = 0;
      let correct = 0;
      questions.forEach((question) => {
        const choice = question.querySelector("[data-course-option]:checked");
        const feedback = question.querySelector("[data-course-feedback]");
        if (choice instanceof HTMLInputElement) {
          answered += 1;
          const isCorrect = Number(choice.value) === Number(question.dataset.answerIndex);
          if (isCorrect) correct += 1;
          if (feedback) feedback.hidden = false;
          question.classList.toggle("course-answer-correct", isCorrect);
          question.classList.toggle("course-answer-incorrect", !isCorrect);
        }
      });
      const result = quiz.querySelector("[data-quiz-result]");
      if (result) result.textContent = answered === questions.length
        ? `You got ${correct} of ${questions.length} correct. Read each explanation to strengthen recall.`
        : `Answer all ${questions.length} questions first (${answered} answered).`;
      if (answered !== questions.length) return;
      const courseId = document.querySelector("[data-mark-complete]")?.dataset.courseId;
      const lessonId = document.querySelector("[data-mark-complete]")?.dataset.lessonId;
      if (!courseId || !lessonId) return;
      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lessonId, completed: false, quizScore: Math.round((correct / questions.length) * 100) }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not save your quiz score.");
      } catch (requestError) {
        if (result) result.textContent += ` Score not saved: ${requestError instanceof Error ? requestError.message : "try again."}`;
      }
    });
  });

  document.querySelectorAll("[data-flashcard]").forEach((card) => {
    card.addEventListener("click", () => {
      const front = card.querySelector(".course-flashcard-front");
      const back = card.querySelector(".course-flashcard-back");
      const showingAnswer = card.getAttribute("aria-pressed") !== "true";
      card.setAttribute("aria-pressed", String(showingAnswer));
      if (front) front.hidden = showingAnswer;
      if (back) back.hidden = !showingAnswer;
      const label = card.querySelector("small");
      if (label) label.textContent = showingAnswer ? "Show prompt" : "Show answer";
    });
  });

  document.querySelectorAll("[data-scenario-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      const scenario = button.closest(".course-scenario");
      const feedback = scenario?.querySelector(".course-scenario-feedback");
      if (feedback) feedback.textContent = `${button.dataset.correct === "true" ? "Good reasoning. " : "Consider another approach. "}${button.dataset.feedback || ""}`;
      scenario?.querySelectorAll("[data-scenario-choice]").forEach((choice) => choice.setAttribute("aria-pressed", String(choice === button)));
    });
  });

  document.querySelectorAll("[data-builder]").forEach((builder) => {
    const drawers = [...builder.querySelectorAll("[data-builder-drawer]")];
    const buttons = [...builder.querySelectorAll("[data-open-drawer]")];
    const backdrop = builder.querySelector(".builder-drawer-backdrop");
    if (backdrop) backdrop.classList.add("builder-drawer-backdrop-closed");

    function showDrawer(name) {
      drawers.forEach((drawer) => {
        const active = drawer.dataset.builderDrawer === name;
        drawer.classList.toggle("builder-drawer-open", active);
        drawer.classList.toggle("builder-drawer-closed", !active);
        drawer.setAttribute("aria-hidden", String(!active));
        drawer.inert = !active;
      });
      if (backdrop) backdrop.classList.remove("builder-drawer-backdrop-closed");
      buttons.forEach((button) => {
        const active = button.dataset.openDrawer === name;
        button.classList.toggle("builder-tool-active", active);
        button.setAttribute("aria-expanded", String(active));
      });
    }

    function hideDrawer() {
      drawers.forEach((drawer) => {
        drawer.classList.remove("builder-drawer-open");
        drawer.classList.add("builder-drawer-closed");
        drawer.setAttribute("aria-hidden", "true");
        drawer.inert = true;
      });
      if (backdrop) backdrop.classList.add("builder-drawer-backdrop-closed");
      buttons.forEach((button) => {
        button.classList.remove("builder-tool-active");
        button.setAttribute("aria-expanded", "false");
      });
    }

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const drawer = drawers.find((item) => item.dataset.builderDrawer === button.dataset.openDrawer);
        if (drawer?.classList.contains("builder-drawer-open")) hideDrawer();
        else showDrawer(button.dataset.openDrawer);
      });
    });
    builder.querySelectorAll("[data-close-drawer]").forEach((button) => button.addEventListener("click", hideDrawer));

    const frame = builder.querySelector("[data-preview-frame]");
    builder.querySelectorAll("[data-preview-size]").forEach((button) => {
      button.addEventListener("click", () => {
        const size = button.dataset.previewSize;
        frame?.classList.remove("preview-frame-desktop", "preview-frame-tablet", "preview-frame-mobile");
        frame?.classList.add(`preview-frame-${size}`);
        builder.querySelectorAll("[data-preview-size]").forEach((other) => {
          other.classList.toggle("preview-device-active", other === button);
          other.setAttribute("aria-pressed", String(other === button));
        });
        builder.dispatchEvent(new Event("builder-preview-size"));
      });
    });

    const canvasState = builder.querySelector("[data-canvas-state]");
    const stage = builder.querySelector("[data-canvas-stage]");
    const viewport = builder.querySelector("[data-canvas-viewport]");
    if (canvasState && stage && viewport) {
      const propertyPanel = builder.querySelector("[data-canvas-properties]");
      const canvasEmpty = builder.querySelector("[data-canvas-empty]");
      const layerList = builder.querySelector("[data-canvas-layers]");
      const skeletonArtboard = builder.querySelector("[data-ai-skeleton-artboard]");
      const saveStatus = builder.querySelector("[data-canvas-save-status]");
      let elements = [];
      let canvasHeight = Number.parseInt(stage.style.height, 10) || 1600;
      let selectedId = "";
      let saveTimer;
      let saving = false;
      let dirty = false;
      let renderTimer;
      try {
        elements = JSON.parse(canvasState.textContent || "[]");
      } catch (error) {
        console.error("Canvas data could not be loaded", error);
        if (saveStatus) {
          saveStatus.textContent = "Canvas data could not be loaded.";
          saveStatus.classList.add("canvas-save-error");
        }
      }

      const selectedObject = () => elements.find((element) => element.id === selectedId);
      const setSaveStatus = (message, isError = false) => {
        if (!saveStatus) return;
        saveStatus.textContent = message;
        saveStatus.classList.toggle("canvas-save-error", isError);
      };
      function refreshCanvasScale() {
        const scale = Math.min(1, Math.max(0.1, (viewport.clientWidth - 20) / 1200));
        stage.style.transform = `scale(${scale})`;
        stage.style.left = `${Math.max(10, (viewport.clientWidth - 1200 * scale) / 2)}px`;
        stage.style.height = `${canvasHeight}px`;
        if (skeletonArtboard) {
          skeletonArtboard.style.left = stage.style.left;
          skeletonArtboard.style.transform = `scale(${scale})`;
          skeletonArtboard.style.height = `${canvasHeight}px`;
          const status = skeletonArtboard.querySelector(".ai-generation-status");
          if (status) status.style.transform = `translate(-50%, -50%) scale(${1 / scale})`;
        }
        viewport.style.height = `${Math.max(320, canvasHeight * scale)}px`;
        viewport.dataset.canvasScale = String(scale);
      }
      builder.addEventListener("builder-preview-size", refreshCanvasScale);
      const createElementNode = (element) => {
        const node = document.createElement("div");
        node.className = `canvas-object canvas-object-${element.type}${element.id === selectedId ? " canvas-object-selected" : ""}`;
        node.dataset.canvasObject = element.id;
        node.style.left = `${element.x}px`;
        node.style.top = `${element.y}px`;
        node.style.width = `${element.width}px`;
        node.style.height = `${element.height}px`;
        node.style.zIndex = String(element.zIndex);
        node.style.transform = `rotate(${element.rotation}deg)`;
        let content;
        if (element.type === "heading" || element.type === "text") {
          content = document.createElement("div");
          content.className = "canvas-object-copy";
          content.textContent = element.content || "";
          content.style.color = element.color;
          content.style.backgroundColor = element.backgroundColor;
          content.style.fontFamily = element.fontFamily === "inherit" ? "inherit" : `var(--font-${element.fontFamily})`;
          content.style.fontSize = `${element.fontSize}px`;
          content.style.textAlign = element.textAlign;
          content.style.borderRadius = `${element.borderRadius}px`;
          if (element.type === "heading") content.style.fontWeight = "750";
        } else if (element.type === "button") {
          content = document.createElement("a");
          content.className = "canvas-object-button";
          content.textContent = element.content || "Button";
          content.href = safePreviewHref(element.href || "#");
          content.style.color = element.color;
          content.style.backgroundColor = element.backgroundColor;
          content.style.fontSize = `${element.fontSize}px`;
          content.style.borderRadius = `${element.borderRadius}px`;
        } else if (element.type === "image") {
          content = document.createElement(element.assetUrl && safePreviewMedia(element.assetUrl) ? "img" : "div");
          if (content instanceof HTMLImageElement) {
            content.src = element.assetUrl;
            content.alt = element.alt || element.content || "Page image";
          } else {
            content.className = "canvas-object-placeholder";
            content.textContent = "Upload or add an image URL";
          }
        } else if (element.type === "video") {
          const videoUrl = getVideoEmbedPreview(element.assetUrl);
          if (videoUrl) {
            content = document.createElement("iframe");
            content.title = element.alt || "Embedded video";
            content.allowFullscreen = true;
            content.referrerPolicy = "strict-origin-when-cross-origin";
            content.sandbox.add("allow-scripts", "allow-same-origin", "allow-presentation");
            content.src = videoUrl;
          } else {
            content = document.createElement("div");
            content.className = "canvas-object-placeholder";
            content.textContent = "Paste a YouTube or Vimeo URL";
          }
        } else if (element.type === "sticker") {
          content = document.createElement("div");
          content.className = "canvas-object-sticker";
          content.textContent = element.content || "✦";
          content.style.color = element.color;
          content.style.backgroundColor = element.backgroundColor;
          content.style.fontSize = `${element.fontSize}px`;
          content.style.borderRadius = `${element.borderRadius}px`;
        } else if (element.type === "shape") {
          content = document.createElement("div");
          content.className = "canvas-object-shape-visual";
          content.style.width = "100%";
          content.style.height = "100%";
          content.style.backgroundColor = element.backgroundColor;
          content.style.borderColor = element.color;
          content.style.borderRadius = `${element.borderRadius}px`;
        } else {
          content = document.createElement("iframe");
          content.className = "canvas-object-html";
          content.title = "Isolated custom canvas element";
          content.setAttribute("sandbox", "allow-scripts");
          content.referrerPolicy = "no-referrer";
          content.srcdoc = customBlockDocument(element.customHtml || "", element.customCss || "", element.customJs || "");
        }
        node.append(content);
        if (element.id === selectedId && !stage.classList.contains("canvas-interactive-preview")) {
          const handle = document.createElement("button");
          handle.className = "canvas-resize-handle";
          handle.type = "button";
          handle.setAttribute("aria-label", "Resize selected object");
          node.append(handle);
        }
        return node;
      };
      function renderCanvas() {
        const activeProperty = document.activeElement?.dataset?.canvasProperty;
        const activeSelection = activeProperty && propertyPanel?.contains(document.activeElement)
          ? {
            start: document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement
              ? document.activeElement.selectionStart
              : null,
            end: document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement
              ? document.activeElement.selectionEnd
              : null,
          }
          : null;
        stage.querySelectorAll("[data-canvas-object]").forEach((node) => node.remove());
        const ordered = [...elements].sort((a, b) => a.zIndex - b.zIndex);
        const extendButton = stage.querySelector("[data-canvas-extend]");
        ordered.forEach((element) => stage.insertBefore(createElementNode(element), extendButton || null));
        if (layerList) {
          layerList.replaceChildren(...[...ordered].reverse().map((element) => {
            const item = document.createElement("li");
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = `${element.type}: ${(element.content || element.alt || "Untitled object").slice(0, 40)}`;
            button.classList.toggle("canvas-layer-active", element.id === selectedId);
            button.dataset.selectCanvasObject = element.id;
            item.append(button);
            return item;
          }));
        }
        const object = selectedObject();
        if (propertyPanel) propertyPanel.hidden = !object;
        if (canvasEmpty) canvasEmpty.hidden = Boolean(object);
        if (object && propertyPanel) {
          propertyPanel.querySelectorAll("[data-canvas-property]").forEach((input) => {
            const key = input.dataset.canvasProperty;
            if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement) {
              input.value = object[key] === undefined || object[key] === null ? "" : String(object[key]);
            }
          });
          const codeFields = propertyPanel.querySelector("[data-canvas-code-fields]");
          if (codeFields) codeFields.hidden = !["function", "html"].includes(object.type);
          const pageLink = propertyPanel.querySelector("[data-canvas-page-link]");
          if (pageLink) pageLink.value = [...pageLink.options].some((option) => option.value === object.href) ? object.href : "";
          if (activeProperty) {
            const activeInput = propertyPanel.querySelector(`[data-canvas-property="${CSS.escape(activeProperty)}"]`);
            activeInput?.focus();
            if (
              activeSelection?.start !== null &&
              activeSelection?.end !== null &&
              (activeInput instanceof HTMLTextAreaElement || (activeInput instanceof HTMLInputElement && ["text", "url"].includes(activeInput.type)))
            ) {
              activeInput.setSelectionRange(activeSelection.start, activeSelection.end);
            }
          }
        }
        refreshCanvasScale();
      }
      async function saveCanvas() {
        if (saving || !dirty) return;
        saving = true;
        dirty = false;
        setSaveStatus("Saving…");
        try {
          const response = await fetch(`/api/projects/${encodeURIComponent(builder.dataset.projectId)}/pages/${encodeURIComponent(builder.dataset.activePage)}/canvas`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ canvasHeight, elements }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not save your canvas.");
          setSaveStatus("All changes saved");
        } catch (error) {
          setSaveStatus(error instanceof Error ? error.message : "Canvas save failed.", true);
        } finally {
          saving = false;
          if (dirty) window.setTimeout(saveCanvas, 900);
        }
      }
      const scheduleSave = () => {
        dirty = true;
        setSaveStatus("Unsaved changes");
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(saveCanvas, 600);
      };
      const selectObject = (id) => {
        selectedId = elements.some((element) => element.id === id) ? id : "";
        renderCanvas();
      };
      builder.querySelector("[data-canvas-preview-toggle]")?.addEventListener("click", (event) => {
        const toggle = event.currentTarget;
        const active = stage.classList.toggle("canvas-interactive-preview");
        toggle.setAttribute("aria-pressed", String(active));
        toggle.textContent = active ? "Return to editing" : "Preview interactions";
        if (!active) renderCanvas();
      });
      const makeId = () => {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      };
      const addElement = (type, assetUrl = "") => {
        if (elements.length >= 100) {
          setSaveStatus("This page already has the maximum of 100 objects.", true);
          return;
        }
        const defaults = {
          heading: ["Your headline", 620, 150, 500, 140, 50],
          text: ["Add your story here.", 620, 330, 470, 180, 22],
          image: ["", 70, 180, 540, 380, 20],
          video: ["", 330, 210, 540, 304, 20],
          button: ["Get started", 620, 570, 250, 64, 18],
          sticker: ["✦", 420, 230, 120, 120, 72],
          shape: ["", 360, 240, 260, 180, 24],
          function: ["Interactive function", 300, 240, 520, 300, 20],
          html: ["Interactive function", 300, 240, 520, 300, 20],
        };
        const [content, x, y, width, height, fontSize] = defaults[type] || defaults.text;
        const element = {
          id: makeId(),
          type,
          content,
          assetUrl,
          href: "",
          x: Math.min(1200 - width, x + (elements.length % 4) * 18),
          y: Math.min(canvasHeight - height, y + (elements.length % 5) * 22),
          width,
          height,
          rotation: 0,
          zIndex: elements.reduce((max, item) => Math.max(max, item.zIndex), -1) + 1,
          fontSize,
          color: type === "button" ? "#ffffff" : type === "shape" ? "#4268e9" : "#202c3b",
          backgroundColor: type === "button" ? "#4268e9" : "transparent",
          fontFamily: "inherit",
          textAlign: "left",
          borderRadius: type === "button" || type === "shape" ? 10 : 0,
          alt: "",
          customHtml: ["function", "html"].includes(type) ? '<section class="interactive-card"><h2>Make it yours</h2><p>Buttons and other controls can respond to visitors.</p><button type="button" class="demo-action">Try the interaction</button><p class="demo-result" aria-live="polite"></p></section>' : "",
          customCss: ["function", "html"].includes(type) ? ".interactive-card{padding:24px;border-radius:16px;background:#eef2ff;color:#25345d;font-family:Arial,sans-serif}.demo-action{padding:10px 16px;border:0;border-radius:8px;color:#fff;background:#4268e9;cursor:pointer}" : "",
          customJs: type === "function" ? 'document.querySelector(".demo-action")?.addEventListener("click",()=>{document.querySelector(".demo-result").textContent="It works! Customize this behavior in JavaScript."})' : "",
        };
        elements.push(element);
        selectedId = element.id;
        renderCanvas();
        scheduleSave();
      };
      let pointerDrag = null;
      stage.addEventListener("pointerdown", (event) => {
        if (stage.classList.contains("canvas-interactive-preview")) return;
        const targetNode = event.target.closest("[data-canvas-object]");
        if (!targetNode) {
          if (event.target === stage) selectObject("");
          return;
        }
        const object = elements.find((item) => item.id === targetNode.dataset.canvasObject);
        if (!object || event.button > 0) return;
        const isResize = Boolean(event.target.closest(".canvas-resize-handle"));
        const selectionChanged = selectedId !== object.id;
        selectedId = object.id;
        if (selectionChanged) renderCanvas();
        const activeNode = stage.querySelector(`[data-canvas-object="${CSS.escape(object.id)}"]`);
        pointerDrag = {
          id: object.id,
          mode: isResize ? "resize" : "move",
          startX: event.clientX,
          startY: event.clientY,
          x: object.x,
          y: object.y,
          width: object.width,
          height: object.height,
        };
        activeNode?.setPointerCapture(event.pointerId);
        event.preventDefault();
      });
      stage.addEventListener("pointermove", (event) => {
        if (!pointerDrag || stage.classList.contains("canvas-interactive-preview")) return;
        const object = elements.find((item) => item.id === pointerDrag.id);
        if (!object) return;
        const scale = Number(viewport.dataset.canvasScale) || 1;
        const dx = (event.clientX - pointerDrag.startX) / scale;
        const dy = (event.clientY - pointerDrag.startY) / scale;
        if (pointerDrag.mode === "resize") {
          object.width = Math.max(40, Math.min(1200 - object.x, pointerDrag.width + dx));
          object.height = Math.max(30, Math.min(canvasHeight - object.y, pointerDrag.height + dy));
        } else {
          object.x = Math.max(0, Math.min(1200 - object.width, pointerDrag.x + dx));
          object.y = Math.max(0, Math.min(canvasHeight - object.height, pointerDrag.y + dy));
        }
        const node = stage.querySelector(`[data-canvas-object="${CSS.escape(object.id)}"]`);
        if (node) {
          node.style.left = `${object.x}px`;
          node.style.top = `${object.y}px`;
          node.style.width = `${object.width}px`;
          node.style.height = `${object.height}px`;
        }
      });
      const finishPointer = () => {
        if (!pointerDrag) return;
        pointerDrag = null;
        renderCanvas();
        scheduleSave();
      };
      stage.addEventListener("pointerup", finishPointer);
      stage.addEventListener("pointercancel", finishPointer);
      stage.addEventListener("click", (event) => {
        if (event.target === stage) selectObject("");
      });
      stage.addEventListener("dragstart", (event) => event.preventDefault());
      builder.querySelectorAll("[data-add-element]").forEach((button) => {
        button.addEventListener("click", () => addElement(button.dataset.addElement));
      });
      propertyPanel?.querySelectorAll("[data-canvas-property]").forEach((input) => {
        input.addEventListener("input", () => {
          const object = selectedObject();
          if (!object) return;
          const key = input.dataset.canvasProperty;
          if (["fontSize", "width", "height", "rotation", "borderRadius"].includes(key)) {
            object[key] = Number(input.value);
          } else {
            object[key] = input.value;
          }
          window.clearTimeout(renderTimer);
          renderTimer = window.setTimeout(renderCanvas, 120);
          scheduleSave();
        });
      });
      propertyPanel?.querySelector("[data-canvas-page-link]")?.addEventListener("change", (event) => {
        const object = selectedObject();
        if (!object) return;
        object.href = event.currentTarget.value || "";
        const hrefInput = propertyPanel.querySelector('[data-canvas-property="href"]');
        if (hrefInput) hrefInput.value = object.href;
        scheduleSave();
      });
      propertyPanel?.querySelector("[data-canvas-delete]")?.addEventListener("click", () => {
        elements = elements.filter((element) => element.id !== selectedId);
        selectedId = "";
        renderCanvas();
        scheduleSave();
      });
      propertyPanel?.querySelector("[data-canvas-forward]")?.addEventListener("click", () => {
        const object = selectedObject();
        if (!object) return;
        object.zIndex = Math.min(999, elements.reduce((max, item) => Math.max(max, item.zIndex), 0) + 1);
        renderCanvas();
        scheduleSave();
      });
      const librarySelect = propertyPanel?.querySelector("[data-canvas-library-select]");
      const libraryName = propertyPanel?.querySelector("[data-canvas-library-name]");
      const libraryStatus = propertyPanel?.querySelector("[data-canvas-library-status]");
      const refreshCanvasLibrary = async (selected = "") => {
        const response = await fetch("/api/block-library");
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load saved code.");
        librarySelect.replaceChildren(new Option("Choose saved code...", ""));
        for (const item of result.blocks || []) librarySelect.add(new Option(item.name, item.id));
        if (selected) librarySelect.value = selected;
        if (!result.blocks?.length) librarySelect.options[0].textContent = "No saved code yet";
      };
      if (librarySelect) {
        refreshCanvasLibrary().catch((error) => {
          if (libraryStatus) libraryStatus.textContent = error instanceof Error ? error.message : "Could not load saved code.";
        });
        propertyPanel.querySelector("[data-canvas-load-library]")?.addEventListener("click", async () => {
          if (!librarySelect.value) return;
          try {
            const response = await fetch(`/api/block-library/${encodeURIComponent(librarySelect.value)}`);
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not load saved code.");
            const object = selectedObject();
            if (!object || !["function", "html"].includes(object.type)) return;
            object.customHtml = result.block.html;
            object.customCss = result.block.css;
            object.customJs = result.block.js;
            if (libraryName) libraryName.value = result.block.name;
            renderCanvas();
            scheduleSave();
            if (libraryStatus) libraryStatus.textContent = `Loaded “${result.block.name}”.`;
          } catch (error) {
            if (libraryStatus) libraryStatus.textContent = error instanceof Error ? error.message : "Could not load saved code.";
          }
        });
        propertyPanel.querySelector("[data-canvas-save-library]")?.addEventListener("click", async (event) => {
          const object = selectedObject();
          if (!object || !["function", "html"].includes(object.type)) return;
          const button = event.currentTarget;
          button.disabled = true;
          if (libraryStatus) libraryStatus.textContent = "Saving reusable code...";
          try {
            const response = await fetch("/api/block-library", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: libraryName?.value || "",
                html: object.customHtml,
                css: object.customCss,
                js: object.customJs,
              }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not save reusable code.");
            await refreshCanvasLibrary(result.block.id);
            if (libraryStatus) libraryStatus.textContent = `Saved “${result.block.name}” for reuse.`;
          } catch (error) {
            if (libraryStatus) libraryStatus.textContent = error instanceof Error ? error.message : "Could not save reusable code.";
          } finally {
            button.disabled = false;
          }
        });
      }
      layerList?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-select-canvas-object]");
        if (button) selectObject(button.dataset.selectCanvasObject);
      });
      builder.querySelector("[data-canvas-extend]")?.addEventListener("click", () => {
        canvasHeight = Math.min(10000, canvasHeight + 600);
        stage.style.height = `${canvasHeight}px`;
        refreshCanvasScale();
        scheduleSave();
      });
      builder.querySelector("[data-canvas-upload]")?.addEventListener("change", async (event) => {
        const input = event.currentTarget;
        const status = builder.querySelector("[data-canvas-upload-status]");
        const file = input.files?.[0];
        if (!file) return;
        input.disabled = true;
        if (status) status.textContent = "Uploading image...";
        try {
          if (file.size > 5 * 1024 * 1024) throw new Error("Images must be 5 MB or smaller.");
          const response = await fetch(`/api/projects/${encodeURIComponent(builder.dataset.projectId)}/media`, {
            method: "POST",
            headers: { "Content-Type": file.type },
            body: file,
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "The image could not be uploaded.");
          addElement("image", result.url);
          if (status) status.textContent = "Image added to the canvas.";
        } catch (error) {
          if (status) status.textContent = error instanceof Error ? error.message : "The image could not be uploaded.";
        } finally {
          input.disabled = false;
          input.value = "";
        }
      });
      document.addEventListener("keydown", (event) => {
        if (!builder.contains(stage) || !selectedObject() || event.target.matches("input,textarea,select,[contenteditable=true]")) return;
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          propertyPanel?.querySelector("[data-canvas-delete]")?.click();
        } else if (event.key.startsWith("Arrow")) {
          event.preventDefault();
          const object = selectedObject();
          const step = event.shiftKey ? 10 : 1;
          if (event.key === "ArrowLeft") object.x = Math.max(0, object.x - step);
          if (event.key === "ArrowRight") object.x = Math.min(1200 - object.width, object.x + step);
          if (event.key === "ArrowUp") object.y = Math.max(0, object.y - step);
          if (event.key === "ArrowDown") object.y = Math.min(canvasHeight - object.height, object.y + step);
          renderCanvas();
          scheduleSave();
        }
      });
      if ("ResizeObserver" in window) new ResizeObserver(refreshCanvasScale).observe(viewport);
      else window.addEventListener("resize", refreshCanvasScale);
      renderCanvas();
    }

    builder.querySelectorAll("[data-section-editor]").forEach((form) => {
      const sectionId = form.dataset.sectionEditor;
      const preview = builder.querySelector(`[data-preview-section="${CSS.escape(sectionId)}"]`);
      let customPreviewTimer;
      form.querySelectorAll("[data-preview-field]").forEach((input) => {
        const update = () => {
          if (["customHtml", "customCss", "customJs"].includes(input.dataset.previewField)) {
            window.clearTimeout(customPreviewTimer);
            customPreviewTimer = window.setTimeout(() => updatePreview(preview, form, input.dataset.previewField, input.value), 250);
          } else {
            updatePreview(preview, form, input.dataset.previewField, input.value);
          }
        };
        input.addEventListener("input", update);
        input.addEventListener("change", update);
      });
      form.querySelector("[data-upload-images]")?.addEventListener("change", async (event) => {
        const fileInput = event.currentTarget;
        const mediaField = form.elements.namedItem("mediaUrl");
        const status = form.querySelector("[data-upload-status]");
        if (!(fileInput instanceof HTMLInputElement) || !(mediaField instanceof HTMLTextAreaElement) || !fileInput.files?.length) return;
        const files = [...fileInput.files];
        fileInput.disabled = true;
        if (status) status.textContent = "Uploading...";
        try {
          for (const file of files) {
            if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is larger than 5 MB.`);
            const response = await fetch(`/api/projects/${encodeURIComponent(builder.dataset.projectId)}/media`, {
              method: "POST",
              headers: { "Content-Type": file.type },
              body: file,
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || `Could not upload ${file.name}.`);
            const currentUrls = mediaField.value.split(/\r?\n/).map((url) => url.trim()).filter(Boolean);
            if (form.elements.namedItem("kind")?.value === "gallery") currentUrls.push(result.url);
            else currentUrls.splice(0, currentUrls.length, result.url);
            mediaField.value = currentUrls.join("\n");
            mediaField.dispatchEvent(new Event("input", { bubbles: true }));
          }
          if (status) status.textContent = "Uploaded. Save this block to keep the image on the page.";
        } catch (error) {
          if (status) status.textContent = error instanceof Error ? error.message : "The image could not be uploaded.";
        } finally {
          fileInput.disabled = false;
          fileInput.value = "";
        }
      });
    });

    window.addEventListener("message", (event) => {
      if (event.origin !== "null" || !event.source || typeof event.data !== "object" || event.data?.type !== "mywebhoster-block-height") return;
      const frame = [...builder.querySelectorAll("[data-preview-custom]")].find((item) => item.contentWindow === event.source);
      if (!frame || !Number.isFinite(event.data.height)) return;
      frame.style.height = `${Math.max(140, Math.min(3000, Math.round(event.data.height)))}px`;
    });

    const librarySelects = [...builder.querySelectorAll("[data-library-select]")];
    const libraryBlocks = new Map();
    const refreshLibrary = async () => {
      const response = await fetch("/api/block-library");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load your saved blocks.");
      libraryBlocks.clear();
      for (const block of result.blocks || []) libraryBlocks.set(block.id, block);
      for (const select of librarySelects) {
        const selectedId = select.value;
        select.replaceChildren(new Option("Choose a saved block...", ""));
        for (const block of libraryBlocks.values()) select.add(new Option(block.name, block.id));
        if (libraryBlocks.has(selectedId)) select.value = selectedId;
        const form = select.closest("[data-section-editor]");
        const loadButton = form?.querySelector("[data-load-library]");
        const deleteButton = form?.querySelector("[data-delete-library]");
        if (loadButton) loadButton.disabled = libraryBlocks.size === 0 || !select.value;
        if (deleteButton) deleteButton.disabled = libraryBlocks.size === 0 || !select.value;
        if (!libraryBlocks.size) select.options[0].textContent = "No saved blocks yet";
      }
    };
    const setLibraryStatus = (form, message, isError = false) => {
      const status = form.querySelector("[data-library-status]");
      if (status) {
        status.textContent = message;
        status.classList.toggle("project-action-error", isError);
      }
    };
    librarySelects.forEach((select) => {
      const form = select.closest("[data-section-editor]");
      select.addEventListener("change", () => {
        const hasSelection = Boolean(select.value);
        const loadButton = form?.querySelector("[data-load-library]");
        const deleteButton = form?.querySelector("[data-delete-library]");
        if (loadButton) loadButton.disabled = !hasSelection;
        if (deleteButton) deleteButton.disabled = !hasSelection;
      });
      form?.querySelector("[data-load-library]")?.addEventListener("click", async () => {
        const blockId = select.value;
        if (!blockId) return;
        const button = form.querySelector("[data-load-library]");
        button.disabled = true;
        try {
          const response = await fetch(`/api/block-library/${encodeURIComponent(blockId)}`);
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not load that saved block.");
          for (const field of ["customHtml", "customCss", "customJs"]) {
            const input = form.elements.namedItem(field);
            if (input instanceof HTMLTextAreaElement) {
              input.value = result.block[field === "customHtml" ? "html" : field === "customCss" ? "css" : "js"];
              input.dispatchEvent(new Event("input", { bubbles: true }));
            }
          }
          const nameInput = form.querySelector("[data-library-name]");
          if (nameInput) nameInput.value = result.block.name;
          setLibraryStatus(form, `Loaded “${result.block.name}”. Save the page block to keep these changes.`);
        } catch (error) {
          setLibraryStatus(form, error instanceof Error ? error.message : "Could not load that saved block.", true);
        } finally {
          button.disabled = false;
        }
      });
      form?.querySelector("[data-save-reusable]")?.addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const name = form.querySelector("[data-library-name]")?.value.trim();
        if (!name) {
          setLibraryStatus(form, "Enter a name for this reusable block first.", true);
          form.querySelector("[data-library-name]")?.focus();
          return;
        }
        button.disabled = true;
        try {
          const response = await fetch("/api/block-library", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              html: form.elements.namedItem("customHtml")?.value || "",
              css: form.elements.namedItem("customCss")?.value || "",
              js: form.elements.namedItem("customJs")?.value || "",
            }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not save this reusable block.");
          await refreshLibrary();
          select.value = result.block.id;
          setLibraryStatus(form, `“${result.block.name}” is saved and available in your other projects.`);
        } catch (error) {
          setLibraryStatus(form, error instanceof Error ? error.message : "Could not save this reusable block.", true);
        } finally {
          button.disabled = false;
        }
      });
      form?.querySelector("[data-delete-library]")?.addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const block = libraryBlocks.get(select.value);
        if (!block || !window.confirm(`Delete “${block.name}” from your reusable block library? Existing page blocks will not change.`)) return;
        button.disabled = true;
        try {
          const response = await fetch(`/api/block-library/${encodeURIComponent(block.id)}`, { method: "DELETE" });
          if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw new Error(result.error || "Could not delete that saved block.");
          }
          select.value = "";
          await refreshLibrary();
          setLibraryStatus(form, `“${block.name}” was removed from your library.`);
        } catch (error) {
          setLibraryStatus(form, error instanceof Error ? error.message : "Could not delete that saved block.", true);
        } finally {
          button.disabled = false;
        }
      });
    });
    if (librarySelects.length) {
      refreshLibrary().catch((error) => {
        for (const select of librarySelects) {
          select.replaceChildren(new Option("Saved blocks unavailable", ""));
          setLibraryStatus(select.closest("[data-section-editor]"), error instanceof Error ? error.message : "Could not load your saved blocks.", true);
        }
      });
    }

    const activePage = builder.dataset.activePage;
    const pageForm = builder.querySelector(".page-editor-form");
    const previewCanvas = builder.querySelector("[data-page-preview]");
    pageForm?.querySelector('[name="fontFamily"]')?.addEventListener("change", (event) => {
      previewCanvas?.classList.forEach((className) => {
        if (className.startsWith("site-font-")) previewCanvas.classList.remove(className);
      });
      previewCanvas?.classList.add(`site-font-${event.currentTarget.value}`);
    });
    pageForm?.querySelector('[name="colorScheme"]')?.addEventListener("change", (event) => {
      previewCanvas?.classList.forEach((className) => {
        if (className.startsWith("site-palette-")) previewCanvas.classList.remove(className);
      });
      previewCanvas?.classList.add(`site-palette-${event.currentTarget.value}`);
    });

    const generateButton = builder.querySelector("[data-generate-copy]");
    generateButton?.addEventListener("click", async () => {
      const aiError = builder.querySelector("[data-ai-error]");
      const prompt = builder.querySelector("[data-ai-prompt]");
      const sectionSelector = builder.querySelector("[data-ai-section]");
      if (aiError) aiError.hidden = true;
      if (!prompt?.value.trim() || !sectionSelector?.value) return;
      generateButton.disabled = true;
      generateButton.textContent = "Generating...";
      try {
        const response = await fetch("/api/ai/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: builder.dataset.projectId,
            pageId: activePage,
            prompt: prompt.value.trim(),
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to generate copy.");
        const sectionForm = builder.querySelector(`[data-section-editor="${CSS.escape(sectionSelector.value)}"]`);
        const bodyField = sectionForm?.querySelector('[name="body"]');
        if (bodyField) {
          bodyField.value = result.content;
          bodyField.dispatchEvent(new Event("input", { bubbles: true }));
          bodyField.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        prompt.value = "";
      } catch (error) {
        if (aiError) {
          aiError.textContent = error instanceof Error ? error.message : "Unable to generate copy.";
          aiError.hidden = false;
        }
      } finally {
        generateButton.disabled = false;
        generateButton.textContent = "Generate draft";
      }
    });

    const buildButton = builder.querySelector("[data-build-site]");
    buildButton?.addEventListener("click", async () => {
      const siteError = builder.querySelector("[data-site-error]");
      const prompt = builder.querySelector("[data-site-prompt]");
      const research = builder.querySelector("[data-site-research]");
      const generationOverlay = builder.querySelector("[data-ai-generation-overlay]");
      const generationMessage = builder.querySelector("[data-ai-generation-message]");
      const generationEta = builder.querySelector("[data-ai-generation-eta]");
      const generationElapsed = builder.querySelector("[data-ai-generation-elapsed]");
      const generationProgress = builder.querySelector("[data-ai-generation-progress]");
      if (siteError) siteError.hidden = true;
      if (!prompt?.value.trim()) return;
      if (!window.confirm("AI will create a connected, freely positioned multi-page design. Existing pages with matching URLs will be replaced; pages not included are kept. Continue?")) return;
      buildButton.disabled = true;
      buildButton.textContent = "Designing project...";
      if (generationOverlay) generationOverlay.hidden = false;
      const generationStartedAt = Date.now();
      const estimatedDuration = 150000;
      const generationMessages = [
        "Planning your page layout…",
        "Designing visual elements…",
        "Creating page content…",
        "Connecting pages and navigation…",
      ];
      const updateGenerationStatus = () => {
        const elapsed = Date.now() - generationStartedAt;
        const remaining = Math.max(0, estimatedDuration - elapsed);
        const elapsedSeconds = Math.floor(elapsed / 1000);
        const remainingSeconds = Math.ceil(remaining / 1000);
        const minutes = Math.floor((remainingSeconds || elapsedSeconds) / 60);
        const seconds = (remainingSeconds || elapsedSeconds) % 60;
        const elapsedMinutes = Math.floor(elapsedSeconds / 60);
        const elapsedRemainder = elapsedSeconds % 60;
        const stageIndex = Math.min(generationMessages.length - 1, Math.floor(elapsed / 35000));
        if (generationMessage) generationMessage.textContent = elapsed >= estimatedDuration ? "Taking a little longer than estimated…" : generationMessages[stageIndex];
        if (generationEta) generationEta.textContent = elapsed >= estimatedDuration
          ? "Still working — larger multi-page designs can take a few minutes"
          : `Estimated time remaining: ${minutes}:${String(seconds).padStart(2, "0")}`;
        if (generationElapsed) generationElapsed.textContent = `Elapsed: ${elapsedMinutes}:${String(elapsedRemainder).padStart(2, "0")}`;
        if (generationProgress) generationProgress.style.width = `${Math.min(92, 8 + (elapsed / estimatedDuration) * 84)}%`;
      };
      updateGenerationStatus();
      const generationTimer = window.setInterval(updateGenerationStatus, 1000);
      builder.dispatchEvent(new Event("builder-preview-size"));
      try {
        const response = await fetch("/api/ai/build-site", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: builder.dataset.projectId,
            prompt: prompt.value.trim(),
            research: research?.checked === true,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to build the website.");
        window.clearInterval(generationTimer);
        if (generationMessage) generationMessage.textContent = "Design ready — opening your updated project…";
        if (generationEta) generationEta.textContent = `${result.createdCount + result.updatedCount} page${result.createdCount + result.updatedCount === 1 ? "" : "s"} finished`;
        if (generationProgress) generationProgress.style.width = "100%";
        const destination = new URL(result.url, window.location.origin);
        if (destination.origin !== window.location.origin) throw new Error("The generated project link was invalid.");
        if (result.warning) destination.searchParams.set("notice", result.warning);
        window.location.assign(destination.href);
      } catch (error) {
        window.clearInterval(generationTimer);
        if (generationOverlay) generationOverlay.hidden = true;
        if (siteError) {
          siteError.textContent = error instanceof Error ? error.message : "Unable to build the website.";
          siteError.hidden = false;
        }
        buildButton.disabled = false;
        buildButton.textContent = "Design project pages";
      }
    });
  });

  function updatePreview(preview, form, field, value) {
    if (!preview) return;
    const kind = form.elements.namedItem("kind")?.value;
    if (kind === "custom" && field === "title") {
      const iframe = preview.querySelector("[data-preview-custom]");
      if (iframe) iframe.title = value || "Custom code block";
      return;
    }
    if (kind === "custom" && ["customHtml", "customCss", "customJs"].includes(field)) {
      const iframe = preview.querySelector("[data-preview-custom]");
      if (iframe) {
        iframe.srcdoc = customBlockDocument(
          form.elements.namedItem("customHtml")?.value || "",
          form.elements.namedItem("customCss")?.value || "",
          form.elements.namedItem("customJs")?.value || "",
        );
      }
      return;
    }
    if (field === "title") {
      const title = preview.querySelector("[data-preview-title]");
      if (title) title.textContent = value;
      preview.querySelectorAll("img").forEach((image, index) => {
        image.alt = kind === "gallery" ? `${value || "Gallery"} image ${index + 1}` : value || "Page image";
      });
      return;
    }
    if (field === "theme") {
      ["light", "soft", "dark", "accent"].forEach((theme) => preview.classList.remove(`site-preview-${theme}`));
      preview.classList.add(`site-preview-${value}`);
      return;
    }
    if (field === "buttonText" || field === "buttonHref") {
      let button = preview.querySelector(".site-preview-button");
      const label = form.elements.namedItem("buttonText")?.value ?? "";
      const href = form.elements.namedItem("buttonHref")?.value ?? "";
      if (label && !button) {
        button = document.createElement("a");
        button.className = "site-preview-button";
        preview.append(button);
      }
      if (button) {
        button.textContent = label;
        button.setAttribute("href", safePreviewHref(href));
        if (!label) button.remove();
      }
      return;
    }
    if (field === "mediaUrl") {
      const urls = value.split(/\r?\n/).map((item) => item.trim()).filter(safePreviewMedia);
      if (kind === "image") {
        const placeholder = preview.querySelector(".site-preview-media-placeholder");
        let figure = preview.querySelector(".site-preview-figure");
        if (!urls.length) {
          figure?.remove();
          if (!placeholder) {
            const empty = document.createElement("div");
            empty.className = "site-preview-media-placeholder";
            empty.innerHTML = "<span>▧</span><strong>Add an image URL or upload an image</strong>";
            preview.append(empty);
          }
          return;
        }
        if (!figure) {
          figure = document.createElement("figure");
          figure.className = "site-preview-figure";
          const image = document.createElement("img");
          image.alt = form.elements.namedItem("title")?.value || "Page image";
          figure.append(image);
          const caption = document.createElement("figcaption");
          caption.dataset.previewBody = "";
          figure.append(caption);
          placeholder?.replaceWith(figure);
          if (!placeholder) preview.append(figure);
        } else {
          placeholder?.remove();
        }
        const image = figure.querySelector("img");
        if (image) image.setAttribute("src", urls[0]);
        if (image) image.alt = form.elements.namedItem("title")?.value || "Page image";
      } else if (kind === "gallery") {
        let gallery = preview.querySelector(".site-preview-gallery");
        const placeholder = preview.querySelector(".site-preview-media-placeholder");
        if (!urls.length) {
          gallery?.remove();
          if (!placeholder) {
            const empty = document.createElement("div");
            empty.className = "site-preview-media-placeholder";
            empty.innerHTML = "<span>▧</span><strong>Add image URLs or upload images</strong>";
            preview.append(empty);
          }
          return;
        }
        if (!gallery && urls.length) {
          gallery = document.createElement("div");
          gallery.className = "site-preview-gallery";
          placeholder?.replaceWith(gallery);
          preview.append(gallery);
        }
        if (gallery) {
          gallery.replaceChildren(...urls.map((url, index) => {
            const image = document.createElement("img");
            image.alt = `${form.elements.namedItem("title")?.value || "Gallery"} image ${index + 1}`;
            image.src = url;
            return image;
          }));
        }
      } else if (kind === "video") {
        const embedUrl = getVideoEmbedPreview(urls[0]);
        let video = preview.querySelector(".site-preview-video");
        const placeholder = preview.querySelector(".site-preview-media-placeholder");
        if (!embedUrl) return;
        if (!video) {
          video = document.createElement("div");
          video.className = "site-preview-video";
          placeholder?.replaceWith(video);
          if (!placeholder) preview.append(video);
        }
        const frame = document.createElement("iframe");
        frame.allowFullscreen = true;
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.sandbox.add("allow-scripts", "allow-same-origin", "allow-presentation");
        frame.src = embedUrl;
        frame.title = form.elements.namedItem("title")?.value || "Embedded video";
        video.replaceChildren(frame);
      }
      return;
    }
    if (field === "body") {
      if (kind === "spacer") {
        preview.style.height = `${Math.min(240, Math.max(24, Number(value) || 96))}px`;
        return;
      }
      if (kind === "faq") {
        const faq = preview.querySelector(".site-preview-faq");
        if (!faq) return;
        faq.replaceChildren(...value.split(/\n\s*\n/).filter(Boolean).map((entry, index) => {
          const [question, ...answer] = entry.split(/\r?\n/);
          const details = document.createElement("details");
          details.open = index === 0;
          const summary = document.createElement("summary");
          summary.textContent = question;
          const paragraph = document.createElement("p");
          paragraph.textContent = answer.join(" ") || "Add an answer in the section editor.";
          details.append(summary, paragraph);
          return details;
        }));
        return;
      }
      let body = preview.querySelector("[data-preview-body]");
      if (kind === "gallery") {
        if (!value) {
          body?.remove();
          return;
        }
        if (!body) {
          body = document.createElement("p");
          body.dataset.previewBody = "";
          const insertBefore = preview.querySelector(".site-preview-gallery, .site-preview-media-placeholder");
          if (insertBefore) preview.insertBefore(body, insertBefore);
          else preview.append(body);
        }
      }
      if (!body) return;
      if (body instanceof HTMLUListElement) {
        body.replaceChildren(...value.split(/\r?\n/).filter(Boolean).map((text) => {
          const item = document.createElement("li");
          item.textContent = text;
          return item;
        }));
      } else {
        body.textContent = value;
      }
    }
  }

  function getVideoEmbedPreview(value) {
    if (!value) return "";
    try {
      const url = new URL(value);
      if (url.protocol !== "https:") return "";
      if (url.hostname === "youtu.be") {
        const id = url.pathname.slice(1).split("/")[0];
        return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : "";
      }
      if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
        const id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts)\/([^/?]+)/)?.[1];
        return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : "";
      }
      if (["vimeo.com", "www.vimeo.com"].includes(url.hostname)) {
        const id = url.pathname.match(/^\/(\d+)/)?.[1];
        return id ? `https://player.vimeo.com/video/${encodeURIComponent(id)}` : "";
      }
    } catch {
      return "";
    }
    return "";
  }

  function safePreviewHref(value) {
    if (value.startsWith("#") || (value.startsWith("/") && !value.startsWith("//")) || value.startsWith("mailto:")) return value;
    try {
      return new URL(value).protocol === "https:" ? value : "#";
    } catch {
      return "#";
    }
  }

  function safePreviewMedia(value) {
    if (value.startsWith("/") && !value.startsWith("//")) return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }

  function customBlockDocument(html, css, js) {
    const block = JSON.stringify({ html, css, js })
      .replace(/</g, "\\u003c")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: http: https:; font-src data: http: https:; media-src data: http: https:; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><style>html,body{margin:0;min-height:100%;font-family:Arial,sans-serif}#block-root{box-sizing:border-box;min-height:140px;padding:20px;overflow:hidden}#block-root img,#block-root video{max-width:100%;height:auto}#block-root iframe{max-width:100%}*{box-sizing:border-box}</style></head><body><main id="block-root"></main><script>const block=${block};const root=document.getElementById("block-root");root.innerHTML=block.html;const authoredStyle=document.createElement("style");authoredStyle.textContent=block.css;document.head.append(authoredStyle);const sendHeight=()=>parent.postMessage({type:"mywebhoster-block-height",height:document.documentElement.scrollHeight},"*");new ResizeObserver(sendHeight).observe(root);addEventListener("load",sendHeight);setTimeout(sendHeight);const authoredScript=document.createElement("script");authoredScript.textContent=block.js;document.body.append(authoredScript);</script></body></html>`;
  }
})();
