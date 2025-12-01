document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const currentUser = localStorage.getItem("currentUser");
  const isLoginPage = window.location.pathname.includes("index.html") || window.location.pathname === "/";

  if (!token || !currentUser) {
    if (!isLoginPage) {
      window.location.href = "index.html";
      return;
    }
  } else {
    if (isLoginPage) {
        try {
            const user = JSON.parse(currentUser);
            let redirectUrl = 'dashboard.html'; // Admin
            if (user.role === 'Usuario') {
                redirectUrl = 'dashboard_empleado.html'; // Empleado
            }
            window.location.href = redirectUrl;
            return;
        } catch(e) {
            localStorage.clear();
        }
    }
    try {
      updateUserInfo(JSON.parse(currentUser));
    } catch(e) {
      console.error("Error al parsear currentUser:", e);
      logout();
    }
  }
});

function updateUserInfo(user) {
  const userNameEl = document.querySelector(".user-name");
  const userEmailEl = document.querySelector(".user-email");
  const userAvatarEl = document.querySelector(".user-avatar");

  if (userNameEl) userNameEl.textContent = user.name;
  if (userEmailEl) userEmailEl.textContent = user.email;
  if (userAvatarEl) {
    userAvatarEl.textContent = user.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase();
  }
}

function logout() {
  localStorage.removeItem("currentUser");
  localStorage.removeItem("token");
  window.location.href = "index.html";
}

window.logout = logout;