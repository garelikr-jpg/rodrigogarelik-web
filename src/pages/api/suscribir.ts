import type { APIRoute } from 'astro';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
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

    const runtimeEnv = (locals as { runtime?: { env?: Record<string, string | undefined> } } | undefined)?.runtime?.env;
    const apiKey = runtimeEnv?.BREVO_API_KEY || import.meta.env.BREVO_API_KEY;
    const listId = Number(runtimeEnv?.BREVO_LIST_ID || import.meta.env.BREVO_LIST_ID || 3);
    const senderEmail = runtimeEnv?.BREVO_SENDER_EMAIL || import.meta.env.BREVO_SENDER_EMAIL || 'garelikr@gmail.com';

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

    const saludo = nombre ? `Hola ${nombre},` : 'Hola,';
    const pdfUrl = 'https://rodrigogarelik.com/downloads/checklist-evaluar-brokers-rodrigo-garelik.pdf';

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
        subject: 'Tu Checklist para evaluar un broker — Rodrigo Garelik',
        htmlContent: `
          <div style="font-family: Arial, sans-serif; color: #1a1a1a; line-height: 1.6; max-width: 600px; margin: 0 auto;">
            <p>${saludo}</p>
            <p>Gracias por descargar el <strong>Checklist para evaluar un broker</strong> de <em>Trading en Latinoamérica</em>.</p>
            <p>Podés acceder y descargar el documento en PDF desde el siguiente enlace:</p>
            <p style="margin: 24px 0;">
              <a href="${pdfUrl}" style="background-color: #111827; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                Descargar Checklist (PDF)
              </a>
            </p>
            <p style="font-size: 14px; color: #4b5563;">
              Recordá siempre aplicar una adecuada <strong>gestión del riesgo</strong> antes de operar en cualquier plataforma.
            </p>
            <p>Un saludo,<br><strong>Rodrigo Garelik</strong><br><a href="https://rodrigogarelik.com" style="color: #2563eb;">rodrigogarelik.com</a></p>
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
  const detail = err instanceof Error ? err.message : String(err);
  return new Response(
    JSON.stringify({ ok: false, message: `Error interno: ${detail}` }),
    { status: 500, headers: { 'Content-Type': 'application/json' } }
  );
}
};