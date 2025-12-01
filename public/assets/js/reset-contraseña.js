document.addEventListener('DOMContentLoaded', () => {
    const resetForm = document.getElementById('resetPasswordForm');
    const resetAlert = document.getElementById('resetAlert');
    const btnReset = document.getElementById('btnReset');
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');

    if (!token) {
        showAlert('Token de reseteo no encontrado. El enlace puede estar corrupto.', 'error');
        btnReset.disabled = true;
    }

    resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        btnReset.disabled = true;
        btnReset.textContent = 'Guardando...';

        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        if (newPassword !== confirmPassword) {
            showAlert('Las contraseñas no coinciden.', 'error');
            btnReset.disabled = false;
            btnReset.textContent = 'Guardar Nueva Contraseña';
            return;
        }

        try {
            const response = await fetch('http://localhost:3000/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Error al resetear la contraseña.');
            }
            showAlert(data.message, 'success');
            btnReset.style.display = 'none';
            
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 3000);

        } catch (error) {
            showAlert(error.message, 'error');
            btnReset.disabled = false;
            btnReset.textContent = 'Guardar Nueva Contraseña';
        }
    });

    function showAlert(message, type) {
        resetAlert.textContent = message;
        resetAlert.className = `alert alert-${type}`;
        resetAlert.classList.remove('hidden');
    }
});