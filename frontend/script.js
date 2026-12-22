// 1. Mobile Hamburger Menu
const hamburger = document.querySelector(".hamburger");
const navLinks = document.querySelector(".nav-links");

function closeMobileNav() {
  if (!hamburger || !navLinks) return;
  navLinks.classList.remove("open");
  hamburger.setAttribute("aria-expanded", "false");
}

if (hamburger && navLinks) {
  hamburger.addEventListener("click", function () {
    const isOpen = navLinks.classList.toggle("open");
    hamburger.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", function (event) {
    if (!event.target.closest(".navbar")) {
      closeMobileNav();
    }
  });
}

// 2. Dark Mode Toggle
const themeToggle = document.querySelector(".theme-toggle");

function applyTheme(theme) {
  if (theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

try {
  if (localStorage.getItem("coffee-theme") === "dark") {
    applyTheme("dark");
  }
} catch (err) {
  // Ignore storage errors
}

if (themeToggle) {
  themeToggle.addEventListener("click", function () {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const nextTheme = isDark ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      localStorage.setItem("coffee-theme", nextTheme);
    } catch (err) {
      // Ignore storage errors
    }
  });
}

// 3. Menu Category Filter & Live Search (only runs on menu.html)
const filterButtons = document.querySelectorAll(".filter-btn");
const menuCategories = document.querySelectorAll(".menu-category");
const menuSearch = document.querySelector("#menu-search");
const menuEmpty = document.querySelector("#menu-empty");
let activeFilter = "all";

function applyMenuFilters() {
  if (menuCategories.length === 0) return;
  const query = menuSearch ? menuSearch.value.trim().toLowerCase() : "";
  let totalVisibleCards = 0;

  menuCategories.forEach(function (category) {
    const type = category.getAttribute("data-category");
    const matchesCategory = activeFilter === "all" || type === activeFilter;
    let visibleInCategory = 0;

    category.querySelectorAll(".menu-card").forEach(function (card) {
      const title = (card.querySelector("h3") ? card.querySelector("h3").textContent : "").toLowerCase();
      const descEl = card.querySelector(".menu-card-desc, .product-sub");
      const notesEl = card.querySelector(".menu-notes");
      const desc = (descEl ? descEl.textContent : "").toLowerCase() + " " + (notesEl ? notesEl.textContent : "").toLowerCase();
      const matchesSearch = !query || title.includes(query) || desc.includes(query);
      const showCard = matchesCategory && matchesSearch;

      card.style.display = showCard ? "" : "none";
      if (showCard) {
        visibleInCategory += 1;
        totalVisibleCards += 1;
        card.classList.remove("filter-enter");
        void card.offsetWidth;
        card.classList.add("filter-enter");
        setTimeout(function () {
          card.classList.remove("filter-enter");
        }, 300);
      }
    });

    if (matchesCategory && visibleInCategory > 0) {
      category.classList.remove("hidden");
    } else {
      category.classList.add("hidden");
    }
  });

  if (menuEmpty) {
    menuEmpty.classList.toggle("visible", totalVisibleCards === 0);
  }
}

if (filterButtons.length > 0 && menuCategories.length > 0) {
  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeFilter = btn.getAttribute("data-filter") || "all";
      filterButtons.forEach(function (b) {
        b.classList.remove("active");
      });
      btn.classList.add("active");
      applyMenuFilters();
    });
  });
}

if (menuSearch) {
  menuSearch.addEventListener("input", applyMenuFilters);
}

// 4. Menu Quick Order Bag & Drawer (only runs on menu.html)
const addBagButtons = document.querySelectorAll(".add-bag-btn");
const bagPill = document.querySelector("#bag-pill");
const bagSummary = document.querySelector("#bag-summary");
const bagClear = document.querySelector("#bag-clear");
const bagOpen = document.querySelector("#bag-open");
const bagModal = document.querySelector("#bag-modal");
const bagModalClose = document.querySelector("#bag-modal-close");
const bagItemsList = document.querySelector("#bag-items-list");
const bagModalTotal = document.querySelector("#bag-modal-total");
const bagConfirmBtn = document.querySelector("#bag-confirm-btn");
const bagConfirmMsg = document.querySelector("#bag-confirm-msg");
const BAG_STORAGE_KEY = "coffee-bag";
let bagItems = {};

function loadBag() {
  try {
    const raw = localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const clean = {};
    Object.keys(parsed).forEach(function (name) {
      const entry = parsed[name];
      if (entry && typeof entry.price === "number" && typeof entry.qty === "number" && entry.qty > 0) {
        clean[name] = { price: entry.price, qty: Math.floor(entry.qty) };
      }
    });
    return clean;
  } catch (err) {
    return {};
  }
}

function saveBag() {
  try {
    localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
  } catch (err) {
    // Ignore storage errors
  }
}

bagItems = loadBag();

function closeBagModal() {
  if (bagModal) bagModal.classList.remove("open");
}

function updateBagUI() {
  let count = 0;
  let total = 0;
  Object.keys(bagItems).forEach(function (name) {
    const item = bagItems[name];
    count += item.qty;
    total += item.price * item.qty;
  });

  if (bagPill && bagSummary) {
    const itemWord = count === 1 ? "item" : "items";
    bagSummary.textContent = "Bag: " + count + " " + itemWord + " · $" + total.toFixed(2);
    bagPill.classList.toggle("visible", count > 0);
  }

  if (bagModalTotal) {
    bagModalTotal.textContent = "Total: $" + total.toFixed(2);
  }

  if (bagItemsList) {
    bagItemsList.innerHTML = "";
    const keys = Object.keys(bagItems);
    if (keys.length === 0) {
      const emptyLi = document.createElement("li");
      emptyLi.textContent = "Your bag is empty.";
      emptyLi.style.padding = "0.75rem 0";
      bagItemsList.appendChild(emptyLi);
    } else {
      keys.forEach(function (name) {
        const item = bagItems[name];
        const li = document.createElement("li");
        li.className = "bag-item-row";

        const info = document.createElement("div");
        const titleEl = document.createElement("strong");
        titleEl.textContent = name;
        const brEl = document.createElement("br");
        const priceEl = document.createElement("small");
        priceEl.textContent = "$" + (item.price * item.qty).toFixed(2);
        info.appendChild(titleEl);
        info.appendChild(brEl);
        info.appendChild(priceEl);

        const controls = document.createElement("div");
        controls.className = "bag-qty-controls";

        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "bag-qty-btn";
        minusBtn.textContent = "−";
        minusBtn.setAttribute("aria-label", "Decrease " + name);
        minusBtn.addEventListener("click", function () {
          item.qty -= 1;
          if (item.qty <= 0) delete bagItems[name];
          saveBag();
          updateBagUI();
        });

        const qtySpan = document.createElement("span");
        qtySpan.textContent = String(item.qty);

        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "bag-qty-btn";
        plusBtn.textContent = "+";
        plusBtn.setAttribute("aria-label", "Increase " + name);
        plusBtn.addEventListener("click", function () {
          item.qty += 1;
          saveBag();
          updateBagUI();
        });

        controls.appendChild(minusBtn);
        controls.appendChild(qtySpan);
        controls.appendChild(plusBtn);
        li.appendChild(info);
        li.appendChild(controls);
        bagItemsList.appendChild(li);
      });
    }
  }
}

if (addBagButtons.length > 0) {
  addBagButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const name = btn.getAttribute("data-name") || "Item";
      const price = parseFloat(btn.getAttribute("data-price") || "0");
      if (bagItems[name]) {
        bagItems[name].qty += 1;
      } else {
        bagItems[name] = { price: price, qty: 1 };
      }
      saveBag();
      const wasVisible = bagPill && bagPill.classList.contains("visible");
      if (bagConfirmMsg) bagConfirmMsg.classList.remove("visible");
      updateBagUI();

      if (bagPill && wasVisible) {
        bagPill.classList.remove("bump");
        void bagPill.offsetWidth;
        bagPill.classList.add("bump");
      }

      btn.textContent = "Added ✓";
      btn.classList.add("added");
      setTimeout(function () {
        btn.textContent = "+ Add";
        btn.classList.remove("added");
      }, 700);
    });
  });
}

if (bagClear) {
  bagClear.addEventListener("click", function () {
    Object.keys(bagItems).forEach(function (k) { delete bagItems[k]; });
    saveBag();
    updateBagUI();
    closeBagModal();
  });
}

if (bagOpen && bagModal) {
  bagOpen.addEventListener("click", function () {
    updateBagUI();
    bagModal.classList.add("open");
  });
}

if (bagModalClose) {
  bagModalClose.addEventListener("click", closeBagModal);
}

if (bagModal) {
  bagModal.addEventListener("click", function (event) {
    if (event.target === bagModal) closeBagModal();
  });
}

if (bagConfirmBtn && bagConfirmMsg) {
  bagConfirmBtn.addEventListener("click", async function () {
    const names = Object.keys(bagItems);
    if (names.length === 0) return;

    const payloadItems = names.map(function (name) {
      return { name: name, qty: bagItems[name].qty };
    });
    const customerInput = document.querySelector("#bag-customer-name");
    const customerName = customerInput ? customerInput.value.trim() : "";
    const apiBase = (window.AETHER_API_BASE || "").replace(/\/+$/, "");

    bagConfirmBtn.disabled = true;
    let message = "Order received! Freshly brewed and baked items will be ready soon.";

    if (apiBase) {
      try {
        const res = await fetch(apiBase + "/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customerName: customerName, items: payloadItems })
        });
        const data = await res.json();
        if (res.ok && data.order && data.order.orderCode) {
          message = "Order " + data.order.orderCode + " saved! Total: $" + Number(data.order.total).toFixed(2) + ".";
        }
      } catch (err) {
        // Offline fallback: keep UX smooth when backend is not running
      }
    }

    Object.keys(bagItems).forEach(function (k) { delete bagItems[k]; });
    saveBag();
    updateBagUI();
    if (customerInput) customerInput.value = "";
    bagConfirmBtn.disabled = false;
    bagConfirmMsg.textContent = message;
    bagConfirmMsg.classList.add("visible");
  });
}

// Hydrate bag UI from localStorage on page load
if (bagPill || bagItemsList) {
  updateBagUI();
}

// Sync menu availability & prices from MySQL API when available (graceful fallback)
(function hydrateLiveMenu() {
  if (menuCategories.length === 0) return;
  const apiBase = (window.AETHER_API_BASE || "").replace(/\/+$/, "");
  if (!apiBase) return;
  fetch(apiBase + "/api/menu")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !Array.isArray(data.items) || data.items.length === 0) return;
      const byName = new Map(data.items.map(function (it) { return [it.name.toLowerCase(), it]; }));
      document.querySelectorAll(".menu-card").forEach(function (card) {
        const h3 = card.querySelector("h3");
        if (!h3) return;
        const live = byName.get(h3.textContent.trim().toLowerCase());
        if (!live) {
          card.style.display = "none";
          return;
        }
        const priceEl = card.querySelector(".menu-card-price");
        if (priceEl) priceEl.textContent = "$" + Number(live.price).toFixed(2);
        const addBtn = card.querySelector(".add-bag-btn");
        if (addBtn) addBtn.setAttribute("data-price", Number(live.price).toFixed(2));
        const descEl = card.querySelector(".menu-card-desc");
        if (descEl && live.description) descEl.textContent = live.description;
      });
    })
    .catch(function () {});
})();

// 5. Gallery Lightbox Carousel (only runs on gallery.html)
const galleryItems = Array.from(document.querySelectorAll(".gallery-item"));
const lightbox = document.querySelector("#lightbox");
const lightboxImg = document.querySelector("#lightbox-img");
const lightboxCaption = document.querySelector("#lightbox-caption");
const lightboxCounter = document.querySelector("#lightbox-counter");
const lightboxClose = document.querySelector(".lightbox-close");
const lightboxPrev = document.querySelector(".lightbox-prev");
const lightboxNext = document.querySelector(".lightbox-next");
let currentSlide = 0;

function showLightboxSlide(index, animate) {
  if (!galleryItems.length || !lightboxImg || !lightboxCaption) return;
  currentSlide = (index + galleryItems.length) % galleryItems.length;

  const item = galleryItems[currentSlide];
  const img = item.querySelector("img");
  const caption = item.querySelector(".gallery-caption");
  if (!img) return;

  function applySlide() {
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxCaption.textContent = caption ? caption.textContent : img.alt;
    if (lightboxCounter) {
      lightboxCounter.textContent = (currentSlide + 1) + " / " + galleryItems.length;
    }
    lightboxImg.classList.remove("fading");
  }

  if (animate) {
    lightboxImg.classList.add("fading");
    setTimeout(applySlide, 120);
  } else {
    applySlide();
  }
}

function closeLightbox() {
  if (!lightbox) return;
  lightbox.classList.remove("open");
}

if (galleryItems.length > 0 && lightbox) {
  galleryItems.forEach(function (item, index) {
    function openItem() {
      showLightboxSlide(index);
      lightbox.classList.add("open");
    }

    item.addEventListener("click", openItem);
    item.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openItem();
      }
    });
  });

  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", function () {
      showLightboxSlide(currentSlide - 1, true);
    });
  }

  if (lightboxNext) {
    lightboxNext.addEventListener("click", function () {
      showLightboxSlide(currentSlide + 1, true);
    });
  }

  if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
  }

  lightbox.addEventListener("click", function (event) {
    if (event.target === lightbox) {
      closeLightbox();
    }
  });

  let touchStartX = 0;
  lightbox.addEventListener("touchstart", function (event) {
    if (event.changedTouches.length > 0) {
      touchStartX = event.changedTouches[0].clientX;
    }
  }, { passive: true });

  lightbox.addEventListener("touchend", function (event) {
    if (event.changedTouches.length > 0) {
      const dx = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 45) {
        showLightboxSlide(dx < 0 ? currentSlide + 1 : currentSlide - 1);
      }
    }
  }, { passive: true });
}

document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    closeMobileNav();
    closeLightbox();
    closeBagModal();
  } else if (lightbox && lightbox.classList.contains("open")) {
    if (event.key === "ArrowLeft") {
      showLightboxSlide(currentSlide - 1, true);
    } else if (event.key === "ArrowRight") {
      showLightboxSlide(currentSlide + 1, true);
    }
  }
});

// 6. Contact Form Alert & Inline Confirmation (only runs on contact.html)
const form = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");

if (form) {
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const apiBase = (window.AETHER_API_BASE || "").replace(/\/+$/, "");
    const payload = {
      name: (form.querySelector("#name") ? form.querySelector("#name").value : "").trim(),
      email: (form.querySelector("#email") ? form.querySelector("#email").value : "").trim(),
      subject: (form.querySelector("#subject") ? form.querySelector("#subject").value : "").trim(),
      message: (form.querySelector("#message") ? form.querySelector("#message").value : "").trim()
    };

    if (apiBase) {
      fetch(apiBase + "/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch(function () {});
    }

    alert("Thank you! Your message has been sent.");
    if (formStatus) {
      formStatus.textContent = "Thank you! Your message has been sent. We will reply shortly.";
      formStatus.classList.add("visible");
    }
    form.reset();
  });
}

// 7. Sticky Header, Scroll Progress Bar & Back to Top
const siteHeader = document.querySelector(".site-header");
const backToTopBtn = document.querySelector(".back-to-top");
const progressBar = document.createElement("div");
progressBar.className = "scroll-progress";
progressBar.setAttribute("aria-hidden", "true");
document.body.appendChild(progressBar);

function updateScrollUI() {
  const y = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0;
  progressBar.style.width = pct.toFixed(1) + "%";

  if (siteHeader) {
    siteHeader.classList.toggle("scrolled", y > 10);
  }
  if (backToTopBtn) {
    backToTopBtn.classList.toggle("visible", y > 240);
  }
}

window.addEventListener("scroll", updateScrollUI, { passive: true });
updateScrollUI();

if (backToTopBtn) {
  backToTopBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

// 8. Home Showcase Row Carousel & Smart Edge Fade (only runs on index.html)
const rowWrappers = document.querySelectorAll(".row-wrapper");
rowWrappers.forEach(function (wrapper) {
  const track = wrapper.querySelector(".product-row");
  const prevBtn = wrapper.querySelector(".row-prev-btn");
  const nextBtn = wrapper.querySelector(".row-next-btn");
  if (!track) return;

  function getStep() {
    const card = track.querySelector(".product-card");
    if (!card) return 300;
    const style = window.getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap || "24") || 24;
    return card.getBoundingClientRect().width + gap;
  }

  function updateCarouselControls() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    const hasPrev = track.scrollLeft > 4;
    if (prevBtn) {
      prevBtn.classList.toggle("is-hidden", !hasPrev);
    }
    wrapper.classList.toggle("has-prev", hasPrev);
    wrapper.classList.toggle("has-more", maxScroll > 8 && track.scrollLeft < maxScroll - 8);
  }

  updateCarouselControls();
  track.addEventListener("scroll", updateCarouselControls, { passive: true });
  window.addEventListener("resize", updateCarouselControls);

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 8) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: getStep(), behavior: "smooth" });
      }
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      if (track.scrollLeft <= 8) {
        track.scrollTo({ left: track.scrollWidth, behavior: "smooth" });
      } else {
        track.scrollBy({ left: -getStep(), behavior: "smooth" });
      }
    });
  }
});

// 9. Staggered Scroll Reveal across Cards & Sections
const revealTargets = document.querySelectorAll(".pillar-item, .story-block, .team-card, .clean-card, .menu-card, .gallery-item, .stat-card, .nocturne-copy");
if ("IntersectionObserver" in window && revealTargets.length > 0) {
  revealTargets.forEach(function (el, idx) {
    el.classList.add("scroll-reveal");
    el.style.transitionDelay = ((idx % 3) * 60) + "ms";
  });

  const revealObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          const target = entry.target;
          target.classList.add("in-view");
          revealObserver.unobserve(target);
          setTimeout(function () {
            target.style.transitionDelay = "";
            target.classList.remove("scroll-reveal", "in-view");
          }, 500);
        }
      });
    },
    { threshold: 0.02 }
  );

  revealTargets.forEach(function (el) {
    revealObserver.observe(el);
  });
}

// 10. Color-Morphing Video Hero Carousel (only runs on index.html)
const videoHero = document.querySelector("#video-hero");
if (videoHero) {
  const slides = Array.from(videoHero.querySelectorAll(".hero-slide"));
  const dots = Array.from(videoHero.querySelectorAll(".hero-dot"));
  const prevArrow = videoHero.querySelector(".hero-arrow-prev");
  const nextArrow = videoHero.querySelector(".hero-arrow-next");
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SLIDE_DURATION = 3000;
  let activeIdx = 0;
  let autoTimer = null;

  function syncVideos() {
    const nextIdx = (activeIdx + 1) % slides.length;
    slides.forEach(function (slide, idx) {
      const vid = slide.querySelector("video");
      if (!vid) return;
      if (idx === activeIdx) {
        vid.preload = "auto";
        if (!prefersReduced) {
          try {
            if (vid.readyState >= 1) vid.currentTime = 0;
          } catch (e) {}
          vid.play().catch(function () {});
        }
      } else {
        vid.pause();
        if (idx === nextIdx) {
          vid.preload = "auto";
        }
      }
    });
  }

  function restartDotAnimation(idx) {
    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === idx);
      dot.setAttribute("aria-selected", String(i === idx));
      const fill = dot.querySelector(".hero-dot-fill");
      if (fill && i === idx) {
        fill.style.animation = "none";
        void fill.offsetWidth;
        fill.style.animation = "";
      }
    });
  }

  function scheduleNext() {
    if (autoTimer) clearTimeout(autoTimer);
    if (prefersReduced || document.hidden) return;
    autoTimer = setTimeout(function () {
      goToSlide(activeIdx + 1);
    }, SLIDE_DURATION);
  }

  function goToSlide(index) {
    if (!slides.length) return;
    activeIdx = (index + slides.length) % slides.length;
    const tint = slides[activeIdx].getAttribute("data-theme-tint");
    if (tint) videoHero.style.backgroundColor = tint;

    slides.forEach(function (slide, i) {
      slide.classList.toggle("is-active", i === activeIdx);
    });

    restartDotAnimation(activeIdx);
    syncVideos();
    scheduleNext();
  }

  if (nextArrow) {
    nextArrow.addEventListener("click", function () {
      goToSlide(activeIdx + 1);
    });
  }

  if (prevArrow) {
    prevArrow.addEventListener("click", function () {
      goToSlide(activeIdx - 1);
    });
  }

  dots.forEach(function (dot, i) {
    dot.addEventListener("click", function () {
      goToSlide(i);
    });
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (autoTimer) clearTimeout(autoTimer);
      slides.forEach(function (slide) {
        const v = slide.querySelector("video");
        if (v) v.pause();
      });
    } else {
      syncVideos();
      scheduleNext();
    }
  });

  let heroTouchX = 0;
  videoHero.addEventListener("touchstart", function (e) {
    if (e.changedTouches.length > 0) heroTouchX = e.changedTouches[0].clientX;
  }, { passive: true });

  videoHero.addEventListener("touchend", function (e) {
    if (e.changedTouches.length > 0) {
      const dx = e.changedTouches[0].clientX - heroTouchX;
      if (Math.abs(dx) > 45) {
        goToSlide(dx < 0 ? activeIdx + 1 : activeIdx - 1);
      }
    }
  }, { passive: true });

  goToSlide(0);
}
