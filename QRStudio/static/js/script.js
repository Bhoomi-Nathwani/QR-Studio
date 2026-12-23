document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("qrForm");
    if (!form) return;

    const generateUrl = form.dataset.generateUrl;
    const downloadUrl = form.dataset.downloadUrl;
    const maxLength = Number(form.dataset.maxLength) || 2000;
    const defaultMode = form.dataset.defaultMode || "instagram";
    const csrfInput = form.querySelector('input[name="csrfmiddlewaretoken"]');
    const csrfToken = csrfInput ? csrfInput.value : "";

    // Navbar scroll styling & auto-collapse on mobile
    const navbar = document.getElementById("mainNavbar");
    const navCollapseEl = document.getElementById("navbarContent");
    const navLinks = document.querySelectorAll(".navbar-nav .nav-link");

    window.addEventListener("scroll", () => {
        if (navbar) {
            navbar.classList.toggle("scrolled", window.scrollY > 24);
        }
    });

    navLinks.forEach((link) => {
        link.addEventListener("click", () => {
            if (navCollapseEl && navCollapseEl.classList.contains("show") && window.bootstrap) {
                const instance = bootstrap.Collapse.getOrCreateInstance(navCollapseEl);
                instance.hide();
            }
        });
    });

    // Footer year
    const yearEl = document.getElementById("currentYear");
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    // Platform & form elements
    const platformTiles = document.querySelectorAll(".platform-tile");
    const selectedPlatformPill = document.getElementById("selectedPlatformPill");
    const modeInput = document.getElementById("qrMode");
    const inputLabel = document.getElementById("inputLabel");
    const inputLeadingIcon = document.getElementById("inputLeadingIcon");
    const inputPrefix = document.getElementById("inputPrefix");
    const dataInput = document.getElementById("qrDataInput");
    const inputHint = document.getElementById("inputHint");
    const charCounter = document.getElementById("charCounter");
    const resolvedPreview = document.getElementById("resolvedPreview");
    const resolvedLinkText = document.getElementById("resolvedLinkText");

    const fgPicker = document.getElementById("fgColorPicker");
    const fgHex = document.getElementById("fgColorHex");
    const bgPicker = document.getElementById("bgColorPicker");
    const bgHex = document.getElementById("bgColorHex");
    const presetDots = document.querySelectorAll(".preset-dot");
    const sizeSelect = document.getElementById("qrSize");

    const contrastBadge = document.getElementById("contrastBadge");
    const contrastText = document.getElementById("contrastText");
    const statusAlert = document.getElementById("statusAlert");

    const generateBtn = document.getElementById("generateBtn");
    const btnLabel = generateBtn.querySelector(".btn-label");
    const btnSpinner = generateBtn.querySelector(".btn-spinner");
    const resetBtn = document.getElementById("resetBtn");

    // Preview elements
    const previewStage = document.getElementById("previewStage");
    const previewBadge = document.getElementById("previewBadge");
    const previewEmpty = document.getElementById("previewEmpty");
    const previewResult = document.getElementById("previewResult");
    const qrPreviewImage = document.getElementById("qrPreviewImage");
    const encodedUrlBox = document.getElementById("encodedUrlBox");
    const encodedUrlLink = document.getElementById("encodedUrlLink");
    const previewMeta = document.getElementById("previewMeta");
    const metaSize = document.getElementById("metaSize");
    const metaMode = document.getElementById("metaMode");
    const metaFgSwatch = document.getElementById("metaFgSwatch");
    const metaBgSwatch = document.getElementById("metaBgSwatch");
    const metaContrast = document.getElementById("metaContrast");

    const downloadPngBtn = document.getElementById("downloadBtn");
    const downloadJpgBtn = document.getElementById("downloadJpgBtn");
    const downloadHint = document.getElementById("downloadHint");

    const defaults = {
        mode: defaultMode,
        fg: fgPicker.value.toUpperCase(),
        bg: bgPicker.value.toUpperCase(),
        size: sizeSelect.value,
    };

    const hexRegex = /^#[0-9A-F]{6}$/;
    let lastGeneratedPayload = null;
    let activeTile = document.querySelector(`.platform-tile[data-mode="${defaultMode}"]`) || platformTiles[0];

    function looksLikeFullUrl(value) {
        const lower = value.toLowerCase();
        return (
            lower.includes("://") ||
            lower.startsWith("www.") ||
            /^[a-z0-9-]+\.[a-z]{2,}\//.test(lower)
        );
    }

    function updatePrefixVisibility() {
        const prefix = activeTile ? activeTile.dataset.prefix : "";
        const raw = dataInput.value.trim();
        const hidePrefix = !prefix || (raw.length > 0 && looksLikeFullUrl(raw));
        inputPrefix.classList.toggle("d-none", hidePrefix);
    }

    function computePreviewLink() {
        if (!activeTile) return "";
        const raw = dataInput.value.trim();
        if (!raw) return "";

        const mode = activeTile.dataset.mode;
        const baseUrl = activeTile.dataset.baseUrl;

        if (mode === "url") {
            return raw.includes("://") ? raw : `https://${raw}`;
        }
        if (looksLikeFullUrl(raw)) {
            return raw.includes("://") ? raw : `https://${raw}`;
        }
        if (mode === "whatsapp") {
            const digits = raw.replace(/[\s+\-()]/g, "");
            return digits ? `https://wa.me/${digits}` : "";
        }
        if (mode === "linkedin") {
            const cleaned = raw.replace(/^@+/, "").replace(/^\/+|\/+$/g, "");
            if (cleaned.startsWith("in/") || cleaned.startsWith("company/")) {
                return `https://www.linkedin.com/${cleaned}`;
            }
            return cleaned ? `https://www.linkedin.com/in/${cleaned}` : "";
        }

        const cleaned = raw.replace(/^@+/, "").replace(/^\/+|\/+$/g, "");
        if (!cleaned || !baseUrl) return "";
        return baseUrl.replace("{value}", cleaned);
    }

    function updateInputMeta() {
        charCounter.textContent = `${dataInput.value.length} / ${maxLength}`;
        updatePrefixVisibility();

        const previewUrl = computePreviewLink();
        if (previewUrl) {
            resolvedLinkText.textContent = previewUrl;
            resolvedPreview.classList.remove("d-none");
        } else {
            resolvedLinkText.textContent = "";
            resolvedPreview.classList.add("d-none");
        }
    }

    function setAlert(type, message) {
        if (!message) {
            statusAlert.className = "status-alert d-none mb-4";
            statusAlert.textContent = "";
            return;
        }
        const iconMap = {
            success: "bi-check-circle-fill",
            error: "bi-exclamation-circle-fill",
            warning: "bi-exclamation-triangle-fill",
        };
        const classMap = {
            success: "alert-success-soft",
            error: "alert-error-soft",
            warning: "alert-warning-soft",
        };
        statusAlert.className = `status-alert ${classMap[type] || "alert-error-soft"} mb-4`;
        statusAlert.innerHTML = "";

        const icon = document.createElement("i");
        icon.className = `bi ${iconMap[type] || "bi-info-circle-fill"} mt-1 flex-shrink-0`;
        const textSpan = document.createElement("span");
        textSpan.textContent = message;

        statusAlert.appendChild(icon);
        statusAlert.appendChild(textSpan);
    }

    function selectPlatform(mode, { focusInput = false } = {}) {
        const tile = document.querySelector(`.platform-tile[data-mode="${mode}"]`);
        if (!tile) return;

        activeTile = tile;
        modeInput.value = mode;

        platformTiles.forEach((btn) => {
            const isActive = btn === tile;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-checked", String(isActive));
        });

        const name = tile.dataset.name;
        const icon = tile.dataset.icon;
        const accent = tile.dataset.accent || "#4F46E5";
        const label = tile.dataset.label;
        const inputType = tile.dataset.inputType || "text";
        const prefix = tile.dataset.prefix || "";
        const placeholder = tile.dataset.placeholder || "";
        const hint = tile.dataset.hint || "";

        selectedPlatformPill.innerHTML = "";
        const pillIcon = document.createElement("i");
        pillIcon.className = `bi ${icon} me-1`;
        pillIcon.style.color = accent;
        selectedPlatformPill.appendChild(pillIcon);
        selectedPlatformPill.appendChild(document.createTextNode(name));

        inputLabel.textContent = label;
        inputLeadingIcon.innerHTML = "";
        const leadIcon = document.createElement("i");
        leadIcon.className = `bi ${icon}`;
        inputLeadingIcon.style.color = accent;
        inputLeadingIcon.style.backgroundColor = `${accent}18`;
        inputLeadingIcon.appendChild(leadIcon);

        inputPrefix.textContent = prefix;
        dataInput.type = inputType;
        dataInput.placeholder = placeholder;

        inputHint.innerHTML = "";
        const hintIcon = document.createElement("i");
        hintIcon.className = "bi bi-info-circle me-1";
        inputHint.appendChild(hintIcon);
        inputHint.appendChild(document.createTextNode(hint));

        setAlert(null, "");
        updateInputMeta();
        if (focusInput) {
            dataInput.focus();
        }
    }

    function relativeLuminance(hex) {
        const clean = hex.replace("#", "");
        const channels = [0, 2, 4].map((idx) => {
            const c = parseInt(clean.slice(idx, idx + 2), 16) / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    }

    function computeContrast(fg, bg) {
        const l1 = relativeLuminance(fg);
        const l2 = relativeLuminance(bg);
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
    }

    function updateContrastIndicator() {
        const fg = fgHex.value.trim().toUpperCase();
        const bg = bgHex.value.trim().toUpperCase();
        if (!hexRegex.test(fg) || !hexRegex.test(bg)) {
            contrastBadge.className = "contrast-badge contrast-warn";
            contrastBadge.querySelector("i").className = "bi bi-exclamation-triangle";
            contrastText.textContent = "Enter valid hex colors";
            return;
        }
        const ratio = computeContrast(fg, bg);
        if (fg === bg) {
            contrastBadge.className = "contrast-badge contrast-bad";
            contrastBadge.querySelector("i").className = "bi bi-x-circle";
            contrastText.textContent = "Same colors (1.0:1)";
        } else if (ratio >= 4.5) {
            contrastBadge.className = "contrast-badge contrast-good";
            contrastBadge.querySelector("i").className = "bi bi-shield-check";
            contrastText.textContent = `Great contrast (${ratio.toFixed(1)}:1)`;
        } else if (ratio >= 3.0) {
            contrastBadge.className = "contrast-badge contrast-good";
            contrastBadge.querySelector("i").className = "bi bi-check-circle";
            contrastText.textContent = `Good contrast (${ratio.toFixed(1)}:1)`;
        } else {
            contrastBadge.className = "contrast-badge contrast-warn";
            contrastBadge.querySelector("i").className = "bi bi-exclamation-triangle";
            contrastText.textContent = `Low contrast (${ratio.toFixed(1)}:1)`;
        }
    }

    function syncPresetDots(target, color) {
        const upper = color.toUpperCase();
        presetDots.forEach((dot) => {
            if (dot.dataset.target === target) {
                dot.classList.toggle("active", dot.dataset.color.toUpperCase() === upper);
            }
        });
    }

    function setLoading(isLoading) {
        generateBtn.disabled = isLoading;
        btnLabel.classList.toggle("d-none", isLoading);
        btnSpinner.classList.toggle("d-none", !isLoading);
    }

    function enableDownloads(enabled) {
        downloadPngBtn.disabled = !enabled;
        downloadJpgBtn.disabled = !enabled;
        downloadHint.textContent = enabled
            ? "Your QR code is ready. Click a format above to download."
            : "Generate a QR code first to enable downloads.";
    }

    function collectPayload() {
        return {
            mode: modeInput.value,
            data: dataInput.value.trim(),
            fg_color: fgHex.value.trim().toUpperCase(),
            bg_color: bgHex.value.trim().toUpperCase(),
            size: Number(sizeSelect.value),
        };
    }

    function validateClient(payload) {
        const platformName = activeTile ? activeTile.dataset.name : "selected platform";
        if (!payload.data) {
            if (payload.mode === "url") {
                return "Please enter a website URL before generating a QR code.";
            }
            if (payload.mode === "whatsapp") {
                return "Please enter a WhatsApp phone number or link.";
            }
            return `Please enter your ${platformName} ID or profile link before generating a QR code.`;
        }
        if (payload.data.length > maxLength) {
            return `Input must be under ${maxLength} characters.`;
        }
        if (!hexRegex.test(payload.fg_color)) {
            return "Please enter a valid 6-digit hex foreground color (e.g., #4F46E5).";
        }
        if (!hexRegex.test(payload.bg_color)) {
            return "Please enter a valid 6-digit hex background color (e.g., #FFFFFF).";
        }
        if (payload.fg_color === payload.bg_color) {
            return "Foreground and background colors cannot be the same.";
        }
        return null;
    }

    // Event bindings
    platformTiles.forEach((tile) => {
        tile.addEventListener("click", () => {
            selectPlatform(tile.dataset.mode, { focusInput: true });
        });
    });

    dataInput.addEventListener("input", updateInputMeta);

    fgPicker.addEventListener("input", () => {
        const upper = fgPicker.value.toUpperCase();
        fgHex.value = upper;
        syncPresetDots("fg", upper);
        updateContrastIndicator();
    });

    bgPicker.addEventListener("input", () => {
        const upper = bgPicker.value.toUpperCase();
        bgHex.value = upper;
        syncPresetDots("bg", upper);
        updateContrastIndicator();
    });

    fgHex.addEventListener("input", () => {
        const raw = fgHex.value.trim().toUpperCase();
        if (hexRegex.test(raw)) {
            fgPicker.value = raw;
            syncPresetDots("fg", raw);
        }
        updateContrastIndicator();
    });

    bgHex.addEventListener("input", () => {
        const raw = bgHex.value.trim().toUpperCase();
        if (hexRegex.test(raw)) {
            bgPicker.value = raw;
            syncPresetDots("bg", raw);
        }
        updateContrastIndicator();
    });

    presetDots.forEach((dot) => {
        dot.addEventListener("click", () => {
            const color = dot.dataset.color.toUpperCase();
            if (dot.dataset.target === "fg") {
                fgPicker.value = color;
                fgHex.value = color;
                syncPresetDots("fg", color);
            } else {
                bgPicker.value = color;
                bgHex.value = color;
                syncPresetDots("bg", color);
            }
            updateContrastIndicator();
        });
    });

    // Generate QR Code via Django backend
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        setAlert(null, "");

        const payload = collectPayload();
        const clientError = validateClient(payload);
        if (clientError) {
            setAlert("error", clientError);
            dataInput.focus();
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(generateUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": csrfToken,
                },
                body: JSON.stringify(payload),
            });

            const result = await response.json();
            if (!response.ok || !result.success) {
                setAlert("error", result.error || "Unable to generate QR code. Please check your input.");
                return;
            }

            // Update preview UI
            qrPreviewImage.src = result.image;
            previewEmpty.classList.add("d-none");
            previewResult.classList.remove("d-none");
            previewStage.classList.add("has-qr");
            previewBadge.textContent = "Ready";
            previewBadge.classList.add("ready");

            // Show clickable encoded URL pill
            encodedUrlLink.href = result.meta.data;
            encodedUrlLink.textContent = result.meta.data;
            encodedUrlBox.classList.remove("d-none");

            // Update metadata chips
            metaSize.innerHTML = `<i class="bi bi-arrows-angle-expand me-1"></i>${result.meta.size} &times; ${result.meta.size} px`;
            metaMode.innerHTML = "";
            const modeChipIcon = document.createElement("i");
            modeChipIcon.className = `bi ${result.meta.platform_icon} me-1`;
            metaMode.appendChild(modeChipIcon);
            metaMode.appendChild(document.createTextNode(result.meta.platform_name));

            metaFgSwatch.style.backgroundColor = result.meta.fg_color;
            metaBgSwatch.style.backgroundColor = result.meta.bg_color;
            metaContrast.textContent = `${result.meta.contrast}:1`;
            previewMeta.classList.remove("d-none");

            // Save normalized payload for downloads
            lastGeneratedPayload = {
                mode: result.meta.mode,
                data: result.meta.data,
                fg_color: result.meta.fg_color,
                bg_color: result.meta.bg_color,
                size: result.meta.size,
            };

            enableDownloads(true);

            if (result.warning) {
                setAlert("warning", `${result.message} Note: ${result.warning}`);
            } else {
                setAlert("success", result.message);
            }
        } catch {
            setAlert("error", "Network error while contacting the server. Please make sure Django is running.");
        } finally {
            setLoading(false);
        }
    });

    // Download handler for PNG and JPG
    async function handleDownload(format, button) {
        if (!lastGeneratedPayload) {
            setAlert("error", "Please generate a QR code before downloading.");
            return;
        }

        const originalHtml = button.innerHTML;
        button.disabled = true;
        button.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Preparing...';

        try {
            const response = await fetch(downloadUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": csrfToken,
                },
                body: JSON.stringify({
                    ...lastGeneratedPayload,
                    format,
                }),
            });

            if (!response.ok) {
                let errorMsg = "Could not download the QR code image.";
                try {
                    const errJson = await response.json();
                    if (errJson.error) errorMsg = errJson.error;
                } catch {
                    // Fallback to generic message
                }
                setAlert("error", errorMsg);
                return;
            }

            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = objectUrl;
            anchor.download = `qr-studio-${lastGeneratedPayload.mode}-${lastGeneratedPayload.size}px.${format}`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(objectUrl);

            setAlert("success", `QR code downloaded as ${format.toUpperCase()}!`);
        } catch {
            setAlert("error", "Download failed due to a connection error. Please try again.");
        } finally {
            button.innerHTML = originalHtml;
            enableDownloads(Boolean(lastGeneratedPayload));
        }
    }

    downloadPngBtn.addEventListener("click", () => handleDownload("png", downloadPngBtn));
    downloadJpgBtn.addEventListener("click", () => handleDownload("jpg", downloadJpgBtn));

    // Reset button
    resetBtn.addEventListener("click", () => {
        dataInput.value = "";
        selectPlatform(defaults.mode);

        fgPicker.value = defaults.fg;
        fgHex.value = defaults.fg;
        bgPicker.value = defaults.bg;
        bgHex.value = defaults.bg;
        syncPresetDots("fg", defaults.fg);
        syncPresetDots("bg", defaults.bg);
        sizeSelect.value = defaults.size;
        updateContrastIndicator();
        updateInputMeta();

        lastGeneratedPayload = null;
        qrPreviewImage.removeAttribute("src");
        previewResult.classList.add("d-none");
        previewEmpty.classList.remove("d-none");
        previewStage.classList.remove("has-qr");
        encodedUrlBox.classList.add("d-none");
        encodedUrlLink.removeAttribute("href");
        encodedUrlLink.textContent = "";
        previewMeta.classList.add("d-none");
        previewBadge.textContent = "Waiting";
        previewBadge.classList.remove("ready");

        enableDownloads(false);
        setAlert(null, "");
        dataInput.focus();
    });

    // Initial state setup
    selectPlatform(defaults.mode);
    updateContrastIndicator();
    updateInputMeta();
    enableDownloads(false);
});
