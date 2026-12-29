const url = "https://en.wikipedia.org/wiki/Unidentified_flying_object";


async function scrapeBooks() {
    const response = await fetch(url, {
        headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
    });

    if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const html = await response.text();

    // Match the title attribute inside the <h3><a title="..."> structure
    // const titleRegex = /<h3>\s*<a[^>]+title="(?<title>[^"]+)"/g;
    // const regex = /.*/gs;
    const regex = /\b(?:\w+\s+){0,5}ufo\b(?:\s+\w+){0,5}/gi;

    /*
    Breakdown
    Regex	Purpose
    \b	    Word boundary
    \w+	    Match one or more word characters
    \s+	    Match one or more whitespace characters
    (?:...)	Non-capturing group
    {0,5}	Match between zero and five times
    ufo	    Target word
    g	    Find multiple matches
    i	    Case insensitive
    */
    const matches = [...html.matchAll(regex)];

    // m[0] contains the matched text itself ("thumbnail")
    const words = matches.map(m => m[0]);
    console.log(words); // ['thumbnail', 'thumbnail', ...] (20 times)

    // m[0] holds the entire matched text
    // console.log(matches[0][0]);

    // // const titles = matches.map(m => m.groups.title);
    // const titles = matches.map(m => m.groups);
    // console.log(titles);
}

scrapeBooks();
