// Retirada el 4 dic 2026 (v4, verify_jwt=true): el envío real lo hace keys-campaign-runner.
// La versión anterior aceptaba cualquier destinatario sin autenticación (relé de correo abierto).
Deno.serve(() => new Response(JSON.stringify({ error: "gone", detail: "Función retirada. Usa keys-campaign-runner." }), { status: 410, headers: { "Content-Type": "application/json" } }));
