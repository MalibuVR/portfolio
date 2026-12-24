const body = document.body;
const text = document.documentElement.lang === "en"
  ? {
      openNav: "Open navigation",
      closeNav: "Close navigation",
      subject: "Enquiry from",
      email: "Email",
      status: "Opening your email app."
    }
  : {
      openNav: "Navigation öffnen",
      closeNav: "Navigation schließen",
      subject: "Kontaktanfrage von",
      email: "E-Mail",
      status: "Dein E-Mail-Programm wird geöffnet."
    };
const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelectorAll(".site-nav a");
const year = document.querySelector("#year");
const revealItems = document.querySelectorAll(".reveal");
const contactForm = document.querySelector(".contact-form");
const formStatus = document.querySelector(".form-status");
const intro = document.querySelector("#intro");

if (year) {
  year.textContent = new Date().getFullYear();
}

if (intro && window.location.hash) {
  intro.remove();
} else if (intro) {
  body.classList.add("intro-active");

  const introDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 500 : 1500;

  window.setTimeout(() => {
    intro.classList.add("is-hidden");
    body.classList.remove("intro-active");
  }, introDuration);
}

if (navToggle) {
  navToggle.addEventListener("click", () => {
    const isOpen = body.classList.toggle("nav-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navToggle.setAttribute("aria-label", isOpen ? text.closeNav : text.openNav);
  });
}

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    body.classList.remove("nav-open");
    navToggle?.setAttribute("aria-expanded", "false");
    navToggle?.setAttribute("aria-label", text.openNav);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && body.classList.contains("nav-open")) {
    navToggle?.click();
    navToggle?.focus();
  }
});

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05 }
  );

  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

if (contactForm) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const data = new FormData(contactForm);
    const name = data.get("Name") || "";
    const email = data.get("E-Mail") || "";
    const message = data.get("Nachricht") || "";
    const positions = [...contactForm.querySelectorAll('input[name="Position"]:checked')]
      .map((box) => box.nextElementSibling.textContent)
      .join(", ");
    const date = String(data.get("Datum") || "").split("-").reverse().join(".");
    const positionLabel = contactForm.querySelector("legend").textContent.replace("?", "");
    const dateLabel = contactForm.querySelector('label[for="date"]').textContent;
    const subject = `${contactForm.dataset.subject || text.subject} ${name}`;
    const body = [
      `Name: ${name}`,
      `${text.email}: ${email}`,
      ...(positions ? [`${positionLabel}: ${positions}`] : []),
      ...(date ? [`${dateLabel}: ${date}`] : []),
      "",
      String(message)
    ].join("\n");

    window.location.href = `mailto:mail@passer-web.de?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    if (formStatus) {
      formStatus.textContent = text.status;
    }
  });
}
