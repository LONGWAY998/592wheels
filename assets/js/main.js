/**
 * 592 WHEELS - Main JavaScript
 * Premium Forged Wheels Manufacturer
 */

document.addEventListener('DOMContentLoaded', () => {
  initMobileMenu();
  initHeroSlideshow();
  initBackToTop();
  initFAQAccordion();
  initHeaderScroll();
  initNewsletterForms();
  initSmoothScroll();
});

/* ---------- Mobile Menu ---------- */
function initMobileMenu() {
  const toggle = document.querySelector('.mobile-menu-toggle');
  const menu = document.querySelector('.mobile-menu');

  if (!toggle || !menu) return;

  toggle.addEventListener('click', () => {
    toggle.classList.toggle('active');
    menu.classList.toggle('active');
    document.body.classList.toggle('menu-open');
  });

  // Close on link click
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      toggle.classList.remove('active');
      menu.classList.remove('active');
      document.body.classList.remove('menu-open');
    });
  });

  // Mobile dropdown toggles
  menu.querySelectorAll('.mobile-menu__dropdown-toggle').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const parent = btn.closest('.mobile-menu__item');
      parent.classList.toggle('submenu-open');
    });
  });
}

/* ---------- Hero Slideshow ---------- */
function initHeroSlideshow() {
  const slides = document.querySelectorAll('.hero__slide');
  const dots = document.querySelectorAll('.hero__dot');
  if (slides.length === 0) return;

  let currentSlide = 0;
  let interval;

  function goToSlide(index) {
    slides[currentSlide].classList.remove('active');
    if (dots.length) dots[currentSlide].classList.remove('active');

    currentSlide = index;
    if (currentSlide >= slides.length) currentSlide = 0;
    if (currentSlide < 0) currentSlide = slides.length - 1;

    slides[currentSlide].classList.add('active');
    if (dots.length) dots[currentSlide].classList.add('active');
  }

  function nextSlide() { goToSlide(currentSlide + 1); }

  // Dot clicks
  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      goToSlide(i);
      resetAutoplay();
    });
  });

  // Arrow clicks
  const prevArrow = document.querySelector('.hero__arrow--prev');
  const nextArrow = document.querySelector('.hero__arrow--next');

  if (prevArrow) {
    prevArrow.addEventListener('click', () => {
      goToSlide(currentSlide - 1);
      resetAutoplay();
    });
  }

  if (nextArrow) {
    nextArrow.addEventListener('click', () => {
      goToSlide(currentSlide + 1);
      resetAutoplay();
    });
  }

  function startAutoplay() {
    interval = setInterval(nextSlide, 5000);
  }

  function resetAutoplay() {
    clearInterval(interval);
    startAutoplay();
  }

  // Initialize
  slides[0].classList.add('active');
  if (dots.length) dots[0].classList.add('active');
  if (slides.length > 1) startAutoplay();
}

/* ---------- Back to Top Button ---------- */
function initBackToTop() {
  const btn = document.querySelector('.back-to-top');
  if (!btn) return;

  window.addEventListener('scroll', () => {
    if (window.scrollY > 500) {
      btn.classList.add('visible');
    } else {
      btn.classList.remove('visible');
    }
  });

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ---------- FAQ Accordion ---------- */
function initFAQAccordion() {
  const faqItems = document.querySelectorAll('.faq-item');

  faqItems.forEach(item => {
    const question = item.querySelector('.faq-item__question');
    if (!question) return;

    question.addEventListener('click', () => {
      const isActive = item.classList.contains('active');
      // Close all
      faqItems.forEach(i => i.classList.remove('active'));
      // Open clicked (unless it was already open)
      if (!isActive) item.classList.add('active');
    });
  });
}

/* ---------- Header Scroll Effect ---------- */
function initHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  let lastScroll = 0;
  window.addEventListener('scroll', () => {
    const currentScroll = window.scrollY;
    if (currentScroll > 100) {
      header.style.boxShadow = '0 2px 20px rgba(0,0,0,0.08)';
    } else {
      header.style.boxShadow = 'none';
    }
    lastScroll = currentScroll;
  });
}

/* ---------- Newsletter Forms ---------- */
function initNewsletterForms() {
  document.querySelectorAll('.site-footer__newsletter-form, .newsletter-cta__form').forEach(form => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = form.querySelector('input[type="email"]');
      if (!input || !input.value) return;

      // Simulate subscription
      const btn = form.querySelector('button');
      const originalText = btn.textContent;
      btn.textContent = 'Subscribed!';
      btn.style.background = '#2e8b57';
      input.value = '';

      setTimeout(() => {
        btn.textContent = originalText;
        btn.style.background = '';
      }, 3000);
    });
  });
}

/* ---------- Smooth Scroll for Anchor Links ---------- */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (href === '#') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

/* ---------- Body class for menu-open ---------- */
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  body.menu-open {
    overflow: hidden;
  }
  .mobile-menu__item.submenu-open .mobile-menu__submenu {
    display: block;
  }
  .mobile-menu__submenu {
    display: none;
    padding-left: 1rem;
  }
  .mobile-menu__dropdown-toggle::after {
    content: ' +';
    font-size: 1.2rem;
    float: right;
  }
  .mobile-menu__item.submenu-open .mobile-menu__dropdown-toggle::after {
    content: ' \\2212';
  }
`;
document.head.appendChild(styleSheet);
