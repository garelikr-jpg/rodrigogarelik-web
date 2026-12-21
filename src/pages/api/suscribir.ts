import type { APIRoute } from 'astro';

export const prerender = false;

const BREVO_API_BASE = 'https://api.brevo.com/v3';
const PDF_URL = 'https://rodrigogarelik.com/downloads/checklist-evaluar-brokers-rodrigo-garelik.pdf';
const NAVY_HEX = '#0B2A4A';
const DEFAULT_LIST_ID = 3;
const DEFAULT_SENDER_EMAIL = 'garelikr@gmail.com';

type RuntimeEnv = Record<string, string | undefined>;

function getRuntimeEnv(locals: App.Locals): RuntimeEnv {
  const fromLocals = (locals as { runtime?: { env?: RuntimeEnv } })?.runtime?.env;
  return fromLocals ?? {};
}

async function brevoFetch(
  path: string,
  apiKey: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; message?: string }> {
  const res = await fetch(`${BREVO_API_BASE}${path}`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify(payload),
  });

  if (res.ok || res.status === 204) {
    return { ok: true, status: res.status };
  }

  const errorData = (await res.json().catch(() => ({}))) as { message?: string };
  return { ok: false, status: res.status, message: errorData.message };
}

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      nombre?: unknown;
    } | null;

    const email = String(body?.email ?? '').trim().toLowerCase();
    const nombre = String(body?.nombre ?? '').trim();

    if (!email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Por favor, ingresa un correo electrónico válido.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const runtimeEnv = getRuntimeEnv(locals);
    const apiKey = runtimeEnv.BREVO_API_KEY || import.meta.env.BREVO_API_KEY;
    const rawListId = runtimeEnv.BREVO_LIST_ID || import.meta.env.BREVO_LIST_ID;
    const listId = Number(rawListId || DEFAULT_LIST_ID) || DEFAULT_LIST_ID;
    const senderEmail =
      runtimeEnv.BREVO_SENDER_EMAIL || import.meta.env.BREVO_SENDER_EMAIL || DEFAULT_SENDER_EMAIL;

    if (!apiKey) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Falta configurar la clave del servicio de correo.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const contactResult = await brevoFetch('/contacts', apiKey, {
      email,
      attributes: nombre ? { NOMBRE: nombre } : {},
      listIds: [listId],
      updateEnabled: true,
    });

    if (!contactResult.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          message: contactResult.message || 'No se pudo registrar tu correo en este momento.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const saludoNombre = nombre || 'lector';
    const emailResult = await brevoFetch('/smtp/email', apiKey, {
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
            <a href="${PDF_URL}" style="background-color: ${NAVY_HEX}; color: #ffffff; border: 1px solid ${NAVY_HEX}; padding: 12px 22px; text-decoration: none; font-weight: 600; display: inline-block;">
              Abrir checklist en PDF
            </a>
          </p>
          <p>Al utilizarlo, te sugiero revisar bloque por bloque los requisitos críticos que correspondan al producto y al canal, distinguir lo verificado de lo que falta confirmar o no aplica, y contrastar siempre la información con fuentes oficiales y con tu propio criterio antes de tomar una decisión.</p>
          <p>Si más adelante quieres seguir leyendo o profundizar en estos temas, puedes hacerlo en <a href="https://rodrigogarelik.com" style="color: ${NAVY_HEX};">rodrigogarelik.com</a>.</p>
          <p>Un saludo,<br>Rodrigo Garelik</p>
        </div>
      `,
    });

    if (!emailResult.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          message:
            emailResult.message ||
            'Te registramos en la lista, pero no pudimos enviar el correo en este momento.',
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