const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

menuToggle?.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle?.setAttribute("aria-expanded", "false");
  });
});

const starButtons = document.querySelectorAll(".star-rating button");
const ratingStatus = document.querySelector(".rating-status");

starButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const rating = Number(button.dataset.rating);

    starButtons.forEach((star) => {
      const isActive = Number(star.dataset.rating) <= rating;
      star.classList.toggle("is-active", isActive);
      star.setAttribute("aria-checked", String(star === button));
    });

    try {
      localStorage.setItem("rayanWebsiteRating", String(rating));
    } catch (error) {
      console.warn("Websitebeoordeling kon niet worden opgeslagen:", error);
    }

    if (ratingStatus) {
      ratingStatus.textContent =
        `${rating} ${rating === 1 ? "ster" : "sterren"} bedankt voor uw beoordeling!`;
    }
  });
});

try {
  const savedRating = Number(localStorage.getItem("rayanWebsiteRating"));
  if (savedRating >= 1 && savedRating <= 5) {
    starButtons.forEach((star) => {
      const isActive = Number(star.dataset.rating) <= savedRating;
      star.classList.toggle("is-active", isActive);
      star.setAttribute("aria-checked", String(Number(star.dataset.rating) === savedRating));
    });
    if (ratingStatus) {
      ratingStatus.textContent =
        `${savedRating} ${savedRating === 1 ? "ster" : "sterren"} bedankt voor uw beoordeling!`;
    }
  }
} catch (error) {
  console.warn("Opgeslagen websitebeoordeling kon niet worden geladen:", error);
}

const appointmentForm = document.querySelector("#appointment-form");
if (window.emailjs) {
  window.emailjs.init({
    publicKey: "pMw_hxHXilyWPQHLv",
  });
}

const SUPABASE_URL = "https://xnxdmyojhecissihjvor.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_Ph6i3Z1XN3z6p5_h-A8aKw_p3MjOWYp";
const BOOKING_LIMIT = 50;
const APPOINTMENT_TIMES = ["09:00", "10:30", "13:00", "14:30", "16:00"];

const appointmentDate = document.querySelector("#appointment-date");
const appointmentTime = document.querySelector("#appointment-time");

if (appointmentDate) {
  const today = new Date();
  const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];
  appointmentDate.min = localToday;
}

async function updateAvailableTimes() {
  if (!appointmentDate || !appointmentTime) return;

  const selectedDate = appointmentDate.value;
  APPOINTMENT_TIMES.forEach((time) => {
    const option = appointmentTime.querySelector(`option[value="${time}"]`);
    if (option) {
      option.disabled = false;
      option.textContent = time;
    }
  });

  const status = appointmentForm?.querySelector(".form-status");
  if (!selectedDate) return;

  const date = new Date(`${selectedDate}T12:00:00`);
  if (date.getDay() === 0 || date.getDay() === 6) {
    appointmentTime.value = "";
    APPOINTMENT_TIMES.forEach((time) => {
      const option = appointmentTime.querySelector(`option[value="${time}"]`);
      if (option) {
        option.disabled = true;
        option.textContent = `${time} — niet beschikbaar`;
      }
    });
    if (status) {
      status.className = "form-status is-error";
      status.textContent =
        "Op zaterdag en zondag zijn geen afspraken mogelijk.";
    }
    return;
  }

  if (status) {
    status.className = "form-status";
    status.textContent = "";
  }

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/get_booked_slots`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_date: selectedDate }),
      }
    );

    if (!response.ok) {
      throw new Error(`Booked slots could not be loaded: ${response.status}`);
    }

    const bookedSlots = await response.json();
    const bookedTimes = new Set(
      bookedSlots.map((slot) => slot.appointment_time)
    );

    APPOINTMENT_TIMES.forEach((time) => {
      const option = appointmentTime.querySelector(`option[value="${time}"]`);
      if (option && bookedTimes.has(time)) {
        option.disabled = true;
        option.textContent = `${time} — al geboekt`;
      }
    });

    if (
      appointmentTime.value &&
      appointmentTime.querySelector(`option[value="${appointmentTime.value}"]`)
        ?.disabled
    ) {
      appointmentTime.value = "";
    }
  } catch (error) {
    console.error("Available appointment slots could not be loaded:", error);
  }
}

appointmentDate?.addEventListener("change", updateAvailableTimes);

async function callBookingFunction(functionName, parameters = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parameters),
  });

  if (!response.ok) {
    throw new Error(`Supabase booking call failed: ${response.status}`);
  }

  return response.json();
}

async function updateBookingAvailability() {
  if (!appointmentForm) return;

  const submitButton = appointmentForm.querySelector('button[type="submit"]');
  const status = appointmentForm.querySelector(".form-status");

  try {
    const state = await callBookingFunction("get_booking_status");

    if (!state.available || state.request_count >= BOOKING_LIMIT) {
      submitButton.disabled = true;
      status.className = "form-status is-error";

      const dateText = new Date(state.reopen_at).toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      status.textContent =
        `Volgeboekt. Nieuwe aanvragen zijn mogelijk vanaf ${dateText}.`;
    } else {
      submitButton.disabled = false;
    }
  } catch (error) {
    console.error("Supabase booking status failed:", error);
  }
}

appointmentForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const status = appointmentForm.querySelector(".form-status");
  const submitButton = appointmentForm.querySelector('button[type="submit"]');

  submitButton.disabled = true;
  submitButton.textContent = "Verzenden...";
  status.className = "form-status";
  status.textContent = "";

  try {
    if (!window.emailjs) {
      throw new Error("EmailJS is niet geladen.");
    }

    const selectedDate = appointmentDate?.value;
    const selectedTime = appointmentTime?.value;
    if (!selectedDate || !selectedTime) {
      throw new Error("Kies een datum en tijd.");
    }

    const date = new Date(`${selectedDate}T12:00:00`);
    if (date < new Date(new Date().setHours(0, 0, 0, 0))) {
      throw new Error("Een verleden datum is niet toegestaan.");
    }
    if (date.getDay() === 0 || date.getDay() === 6) {
      throw new Error("Op zaterdag en zondag zijn geen afspraken mogelijk.");
    }

    const currentStatus = await callBookingFunction("get_booking_status");
    if (!currentStatus.available) {
      await updateBookingAvailability();
      return;
    }

    const slot = await callBookingFunction("reserve_appointment_slot", {
      p_date: selectedDate,
      p_time: selectedTime,
    });

    if (!slot.available) {
      await updateAvailableTimes();
      status.className = "form-status is-error";
      status.textContent =
        slot.reason === "already_booked"
          ? "Deze tijd is zojuist geboekt. Kies een andere tijd."
          : "Deze datum of tijd kan niet worden gekozen.";
      return;
    }

    await window.emailjs.sendForm(
      "service_avxiouk",
      "template_3zb5fxl",
      appointmentForm
    );

    await window.emailjs.sendForm(
      "service_avxiouk",
      "template_fwrrzja",
      appointmentForm
    );

    const booking = await callBookingFunction("reserve_appointment");

    status.className = "form-status is-success";
    status.textContent =
      booking.request_count >= BOOKING_LIMIT
        ? "Bedankt! Je afspraakaanvraag is verzonden. Deze aanvraagperiode is nu volgeboekt."
        : "Bedankt! Je afspraakaanvraag is verzonden. We nemen binnenkort contact met je op.";
    appointmentForm.reset();
  } catch (error) {
    console.error("Afspraak versturen mislukt:", error);
    status.className = "form-status is-error";
    status.textContent =
      error.message?.includes("datum") ||
      error.message?.includes("tijd") ||
      error.message?.includes("zaterdag")
        ? error.message
        : "Het formulier kon niet worden verzonden. Probeer het opnieuw.";
  } finally {
    submitButton.innerHTML = "Afspraak aanvragen <span>→</span>";
    await updateBookingAvailability();
  }
});

updateBookingAvailability();