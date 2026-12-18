import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const nombre = String(body.nombre || '').trim();

    if (!email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Por favor, ingresa un correo electrónico válido.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = env.BREVO_API_KEY || import.meta.env.BREVO_API_KEY;
    const listId = Number(env.BREVO_LIST_ID || import.meta.env.BREVO_LIST_ID || 3);
    const senderEmail = env.BREVO_SENDER_EMAIL || import.meta.env.BREVO_SENDER_EMAIL || 'garelikr@gmail.com';

    if (!apiKey) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Falta configurar la clave del servicio de correo.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const createContactRes = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        email,
        attributes: nombre ? { NOMBRE: nombre } : {},
        listIds: [listId],
        updateEnabled: true,
      }),
    });

    if (!createContactRes.ok && createContactRes.status !== 204) {
      const errorData = await createContactRes.json().catch(() => ({}));
      return new Response(
        JSON.stringify({
          ok: false,
          message: errorData.message || 'No se pudo registrar tu correo en este momento.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const saludoNombre = nombre || 'lector';
    const pdfUrl = 'https://rodrigogarelik.com/downloads/checklist-evaluar-brokers-rodrigo-garelik.pdf';
    const navyHex = '#0B2A4A'; // Reemplazar por el hex exacto de --color-navy si difiere

    const sendEmailRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: 'Rodrigo Garelik',
          email: senderEmail,
        },
        to: [{ email, ...(nombre ? { name: nombre } : {}) }],
        subject: 'Checklist para evaluar un broker — Trading en Latinoamérica',
        htmlContent: `
          <div style="font-family: Arial, sans-serif; color: #1a1a1a; line-height: 1.65; max-width: 600px; margin: 0 auto;">
            <p>Hola ${saludoNombre},</p>
            <p>Aquí tienes el checklist reutilizable vinculado a <em>Trading en Latinoamérica: No caigas en estafas</em>. A diferencia de la sección del capítulo 8 pensada para una revisión puntual, este archivo está preparado para que lo descargues y lo uses cada vez que evalúes una plataforma o repitas la revisión periódica cada tres a seis meses.</p>
            <p>Puedes abrirlo o descargarlo desde este enlace:</p>
            <p style="margin: 24px 0;">
              <a href="${pdfUrl}" style="background-color: ${navyHex}; color: #ffffff; border: 1px solid ${navyHex}; padding: 12px 22px; text-decoration: none; font-weight: 600; display: inline-block;">
                Abrir checklist en PDF
              </a>
            </p>
            <p>Al utilizarlo, te sugiero revisar bloque por bloque los requisitos críticos que correspondan al producto y al canal, distinguir lo verificado de lo que falta confirmar o no aplica, y contrastar siempre la información con fuentes oficiales y con tu propio criterio antes de tomar una decisión.</p>
            <p>Si más adelante quieres seguir leyendo o profundizar en estos temas, puedes hacerlo en <a href="https://rodrigogarelik.com" style="color: ${navyHex};">rodrigogarelik.com</a>.</p>
            <p>Un saludo,<br>Rodrigo Garelik</p>
          </div>
        `,
      }),
    });

    if (!sendEmailRes.ok) {
      const emailError = await sendEmailRes.json().catch(() => ({}));
      return new Response(
        JSON.stringify({
          ok: false,
          message: emailError.message || 'Te registramos en la lista, pero no pudimos enviar el correo en este momento.',
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: 'Listo. En unos minutos recibirás el checklist en tu correo.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error en /api/suscribir:', err);
    return new Response(
      JSON.stringify({ ok: false, message: 'Ocurrió un error inesperado al procesar tu solicitud.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};