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

// 3. Menu Category Filter (only runs on menu.html)
const filterButtons = document.querySelectorAll(".filter-btn");
const menuCategories = document.querySelectorAll(".menu-category");

if (filterButtons.length > 0 && menuCategories.length > 0) {
  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const selected = btn.getAttribute("data-filter");

      filterButtons.forEach(function (b) {
        b.classList.remove("active");
      });
      btn.classList.add("active");

      menuCategories.forEach(function (category) {
        const type = category.getAttribute("data-category");
        if (selected === "all" || type === selected) {
          category.classList.remove("hidden");
        } else {
          category.classList.add("hidden");
        }
      });
    });
  });
}

// 4. Menu Quick Order Bag (only runs on menu.html)
const addBagButtons = document.querySelectorAll(".add-bag-btn");
const bagPill = document.querySelector("#bag-pill");
const bagSummary = document.querySelector("#bag-summary");
const bagClear = document.querySelector("#bag-clear");
let bagCount = 0;
let bagTotal = 0;

function updateBagUI() {
  if (!bagPill || !bagSummary) return;
  const itemWord = bagCount === 1 ? "item" : "items";
  bagSummary.textContent = "Bag: " + bagCount + " " + itemWord + " · $" + bagTotal.toFixed(2);
  bagPill.classList.toggle("visible", bagCount > 0);
}

if (addBagButtons.length > 0) {
  addBagButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const price = parseFloat(btn.getAttribute("data-price") || "0");
      bagCount += 1;
      bagTotal += price;
      updateBagUI();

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
    bagCount = 0;
    bagTotal = 0;
    updateBagUI();
  });
}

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

function showLightboxSlide(index) {
  if (!galleryItems.length || !lightboxImg || !lightboxCaption) return;
  currentSlide = (index + galleryItems.length) % galleryItems.length;

  const item = galleryItems[currentSlide];
  const img = item.querySelector("img");
  const caption = item.querySelector(".gallery-caption");
  if (!img) return;

  lightboxImg.src = img.src;
  lightboxImg.alt = img.alt;
  lightboxCaption.textContent = caption ? caption.textContent : img.alt;
  if (lightboxCounter) {
    lightboxCounter.textContent = (currentSlide + 1) + " / " + galleryItems.length;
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
      showLightboxSlide(currentSlide - 1);
    });
  }

  if (lightboxNext) {
    lightboxNext.addEventListener("click", function () {
      showLightboxSlide(currentSlide + 1);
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
  } else if (lightbox && lightbox.classList.contains("open")) {
    if (event.key === "ArrowLeft") {
      showLightboxSlide(currentSlide - 1);
    } else if (event.key === "ArrowRight") {
      showLightboxSlide(currentSlide + 1);
    }
  }
});

// 6. Contact Form Alert & Inline Confirmation (only runs on contact.html)
const form = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");

if (form) {
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    alert("Thank you! Your message has been sent.");
    if (formStatus) {
      formStatus.textContent = "Thank you! Your message has been sent. We will reply shortly.";
      formStatus.classList.add("visible");
    }
    form.reset();
  });
}

// 7. Sticky Header & Back to Top
const siteHeader = document.querySelector(".site-header");
const backToTopBtn = document.querySelector(".back-to-top");

window.addEventListener("scroll", function () {
  const y = window.scrollY;
  if (siteHeader) {
    siteHeader.classList.toggle("scrolled", y > 10);
  }
  if (backToTopBtn) {
    backToTopBtn.classList.toggle("visible", y > 240);
  }
});

if (backToTopBtn) {
  backToTopBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

// 8. Home Showcase Row Carousel (only runs on index.html)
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
