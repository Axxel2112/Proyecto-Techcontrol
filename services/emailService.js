
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER, 
        pass: process.env.EMAIL_PASS,
    },
});

console.log('Servicio de Email (Gmail) configurado.');

/**
 * Envía un email de bienvenida al nuevo usuario.
 * @param {string} userEmail 
 * @param {string} userName 
 * @param {string} userUsername
 * @param {string} password 
 */
async function sendWelcomeEmail(userEmail, userName, userUsername, password) {
    if (!transporter) {
        console.error('El servicio de email no está configurado.');
        return;
    }

    const mailOptions = {
        from: `"Admin TechControl" <${process.env.EMAIL_USER}>`,
        to: userEmail, 
        subject: '¡Bienvenido a TechControl!',
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>¡Hola, ${userName}!</h2>
                <p>Te damos la bienvenida a TechControl.</p>
                <p>Tu cuenta ha sido creada exitosamente por un administrador.</p>
                <p>Puedes iniciar sesión usando tu nombre de usuario:</p>
                <h3 style="padding: 10px; background: #f4f4f4; border-radius: 5px;">${userUsername}</h3>
                
                <p>Tu contraseña temporal asignada es:</p>
                <h3 style="padding: 10px; background: #f4f4f4; border-radius: 5px;">${password}</h3>
                <p style="color: #c0392b; font-weight: bold;">
                    Por favor, inicia sesión y cambia esta contraseña de inmediato desde la sección "Mi Perfil".
                </p>
                <br>
                <p>Saludos,<br>El equipo de TechControl</p>
            </div>
        `
    };

    try {
        let info = await transporter.sendMail(mailOptions);
        console.log('Email de bienvenida (con contraseña) enviado: %s', info.messageId);
        
    } catch (error) {
        console.error('Error al enviar el email de bienvenida:', error);
    }
}


/**
 * Envía un email de reseteo de contraseña.
 * @param {string} userEmail 
 * @param {string} userName 
 * @param {string} resetLink
 */
async function sendResetPasswordEmail(userEmail, userName, resetLink) {
    if (!transporter) {
        console.error('El servicio de email no está configurado.');
        return;
    }

    const mailOptions = {
        from: `"Admin TechControl" <${process.env.EMAIL_USER}>`,
        to: userEmail, 
        subject: 'Solicitud de Reseteo de Contraseña - TechControl',
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>¡Hola, ${userName}!</h2>
                <p>Recibimos una solicitud para resetear tu contraseña.</p>
                <p>Si no fuiste tú, por favor ignora este mensaje.</p>
                <p>Para crear una nueva contraseña, haz clic en el siguiente enlace. El enlace es válido por 15 minutos:</p>
                <p style="text-align: center;">
                    <a href="${resetLink}" 
                       style="background-color: #1f2937; color: white; padding: 12px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                        Resetear Contraseña
                    </a>
                </p>
                <p>Si el botón no funciona, copia y pega esta URL en tu navegador:</p>
                <p><small>${resetLink}</small></p>
                <br>
                <p>Saludos,<br>El equipo de TechControl</p>
            </div>
        `
    };

    try {
        let info = await transporter.sendMail(mailOptions);
        console.log('Email de reseteo enviado a Gmail: %s', info.messageId);
        
    } catch (error) {
        console.error('Error al enviar el email de reseteo:', error);
    }
}

/**
 * Envía un email notificando
 * @param {string} userEmail 
 * @param {string} userName 
 */
async function sendPasswordChangedNotificationEmail(userEmail, userName) {
    if (!transporter) {
        console.error('El servicio de email no está configurado.');
        return;
    }

    const mailOptions = {
        from: `"Admin TechControl" <${process.env.EMAIL_USER}>`,
        to: userEmail,
        subject: 'Alerta de Seguridad: Tu contraseña de TechControl ha sido cambiada',
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>¡Hola, ${userName}!</h2>
                <p>Este es un aviso de seguridad para informarte que tu contraseña de la cuenta TechControl ha sido cambiada exitosamente.</p>
                <p>La fecha y hora del cambio fue: ${new Date().toLocaleString('es-ES')}.</p>
                <br>
                <p><b>Si no fuiste tú quien realizó este cambio</b>, por favor, contacta a un administrador o utiliza la opción "Olvidé mi contraseña" de inmediato para asegurar tu cuenta.</p>
                <br>
                <p>Saludos,<br>El equipo de TechControl</p>
            </div>
        `
    };

    try {
        let info = await transporter.sendMail(mailOptions);
        console.log('Email de notificación de cambio de contraseña enviado: %s', info.messageId);
        
    } catch (error) {
        console.error('Error al enviar el email de notificación:', error);
    }
}

module.exports = {
    sendWelcomeEmail,
    sendResetPasswordEmail,
    sendPasswordChangedNotificationEmail
};