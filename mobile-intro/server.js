const express = require('express');
const app = express();

app.use(express.json());

// ⚠️ ACÁ PEGÁ TU CLAVE SECRETA (La otra clave que te dio Google)
const SECRET_KEY = "6Ldo5-wsAAAAABhjt9pbddT2lRsXJnK9nNiGz7Ny"; 

// Este es el camino (endpoint) que va a recibir el captcha de tu app
app.post('/verificar', async (req, res) => {
    const { token } = req.body;

    // Le enviamos el token a Google con el método POST que exige
    const respuestaGoogle = await fetch('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            secret: SECRET_KEY,
            response: token
        })
    });

    const data = await respuestaGoogle.json();

    // Si Google dice que está todo ok, respondemos éxito
    if (data.success) {
        res.json({ success: true, message: "¡Validado correctamente!" });
    } else {
        res.status(400).json({ success: false, error: "Validación fallida" });
    }
});

// El servidor se queda escuchando en el puerto 3000
app.listen(3000, () => {
    console.log("Servidor corriendo en el puerto 3000");
});