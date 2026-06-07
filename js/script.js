if (window.lucide) {
  window.lucide.createIcons();
}

document.querySelectorAll("[data-carousel]").forEach(function (carousel) {
  var track = carousel.querySelector("[data-carousel-track]");
  var slides = Array.from(carousel.querySelectorAll(".gallery-carousel-slide"));
  var prevButton = carousel.querySelector("[data-carousel-prev]");
  var nextButton = carousel.querySelector("[data-carousel-next]");
  var dots = Array.from(carousel.querySelectorAll("[data-carousel-dot]"));
  var currentIndex = 0;
  var autoRotate;

  if (!track || slides.length === 0) {
    return;
  }

  function updateCarousel() {
    track.style.transform = "translateX(-" + currentIndex * 100 + "%)";

    dots.forEach(function (dot, index) {
      dot.classList.toggle("is-active", index === currentIndex);
    });
  }

  function goToSlide(index) {
    currentIndex = (index + slides.length) % slides.length;
    updateCarousel();
  }

  function startAutoRotate() {
    autoRotate = window.setInterval(function () {
      goToSlide(currentIndex + 1);
    }, 5000);
  }

  function stopAutoRotate() {
    window.clearInterval(autoRotate);
  }

  if (prevButton) {
    prevButton.addEventListener("click", function () {
      goToSlide(currentIndex - 1);
    });
  }

  if (nextButton) {
    nextButton.addEventListener("click", function () {
      goToSlide(currentIndex + 1);
    });
  }

  dots.forEach(function (dot, index) {
    dot.addEventListener("click", function () {
      goToSlide(index);
    });
  });

  carousel.addEventListener("mouseenter", stopAutoRotate);
  carousel.addEventListener("mouseleave", startAutoRotate);

  updateCarousel();
  startAutoRotate();
});

document.querySelectorAll(".faq-trigger").forEach(function (trigger) {
  trigger.addEventListener("click", function () {
    var content = trigger.nextElementSibling;
    var icon = trigger.querySelector("svg");
    var isHidden = content.hasAttribute("hidden");

    document.querySelectorAll(".faq-content").forEach(function (panel) {
      if (panel !== content) {
        panel.setAttribute("hidden", "");
      }
    });

    document.querySelectorAll(".faq-trigger svg").forEach(function (otherIcon) {
      if (otherIcon !== icon) {
        otherIcon.style.transform = "rotate(0deg)";
      }
    });

    if (isHidden) {
      content.removeAttribute("hidden");
      if (icon) {
        icon.style.transform = "rotate(180deg)";
      }
    } else {
      content.setAttribute("hidden", "");
      if (icon) {
        icon.style.transform = "rotate(0deg)";
      }
    }
  });
});
