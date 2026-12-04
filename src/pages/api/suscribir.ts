import type { APIRoute } from 'astro';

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

    const apiKey = import.meta.env.BREVO_API_KEY;
    const listId = Number(import.meta.env.BREVO_LIST_ID || 3);

    if (!apiKey) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Falta configurar la clave del servicio de correo.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 1. Crear o actualizar el contacto y asociarlo a la lista #3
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

    // 2. Forzar el alta explícita en la lista para disparar el reingreso si el lector ya existía
    await fetch(`https://api.brevo.com/v3/contacts/lists/${listId}/contacts/add`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        emails: [email],
      }),
    });

    return new Response(
      JSON.stringify({
        ok: true,
        message: 'Listo. En unos minutos recibirás el checklist en tu correo.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(
      JSON.stringify({
        ok: false,
        message: 'Ocurrió un error inesperado al procesar tu solicitud.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};