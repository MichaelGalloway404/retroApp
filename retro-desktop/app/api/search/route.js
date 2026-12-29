export async function GET() {
    try {
        const url = "https://en.wikipedia.org/wiki/Unidentified_flying_object";

        const response = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            }
        });

        if (!response.ok) {
            throw new Error(`Wikipedia HTTP error: ${response.status}`);
        }

        const html = await response.text();

        return Response.json({ html });

    } catch (error) {

        console.error(error);

        return Response.json(
            { error: error.message },
            { status: 500 }
        );
    }
}