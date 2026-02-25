export async function GET() {
  return Response.json({
    ok: true,
    name: "bridgerton-ball",
    timestamp: Date.now()
  });
}