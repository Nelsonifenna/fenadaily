// Competition-level where-to-watch guidance, checked December 2026
// against UEFA's broadcast partner list and current rights reporting.
// Rights are sold by competition and territory and channel assignment
// varies by match, so this never promises a specific channel for a
// specific fixture. Fena Daily does not stream matches.

export type BroadcasterGuide = { region: string; guidance: string }[];

const GUIDES: Record<string, BroadcasterGuide> = {
  "premier-league": [
    { region: "Nigeria and sub-Saharan Africa", guidance: "SuperSport on DStv and GOtv, with streaming on the DStv app. Check the SuperSport guide for the channel assigned to this match." },
    { region: "United Kingdom", guidance: "Sky Sports and TNT Sports share live Premier League coverage. Not every match is televised in the UK, including Saturday 3pm kickoffs, so check the listings." },
    { region: "United States", guidance: "NBC, USA Network and Peacock carry Premier League coverage. Check which service has this match." },
    { region: "India", guidance: "Star Sports channels and JioHotstar carry Premier League coverage." },
  ],
  "champions-league": [
    { region: "Nigeria and sub-Saharan Africa", guidance: "SuperSport on DStv and GOtv, with Canal+ Afrique and New World TV in some territories. Check the guide for the channel assigned to this match." },
    { region: "United Kingdom", guidance: "TNT Sports carries most Champions League matches, with selected matches on Amazon Prime Video and highlights on the BBC." },
    { region: "United States", guidance: "Paramount+ streams Champions League matches in English, with Spanish coverage on TUDN and ViX." },
    { region: "India", guidance: "Sony Sports Network channels and SonyLIV carry Champions League coverage." },
  ],
  "la-liga": [
    { region: "Nigeria and Africa", guidance: "SuperSport and StarTimes commonly carry La Liga in Nigeria. Check local listings for this match." },
    { region: "United Kingdom", guidance: "Premier Sports and LaLigaTV carry La Liga coverage in the UK." },
    { region: "United States", guidance: "ESPN, ESPN+ and ESPN Deportes carry La Liga coverage in the US." },
    { region: "India", guidance: "Check local sports listings, as La Liga rights in India change by season." },
  ],
  "bundesliga": [
    { region: "Nigeria and Africa", guidance: "Canal+ holds Bundesliga rights across much of Africa including Nigeria. Check local listings for this match." },
    { region: "United Kingdom", guidance: "Sky Sports shows selected Bundesliga matches in the UK." },
    { region: "United States", guidance: "USA Network shows selected Bundesliga matches, with streaming coverage announced by the league's US partners. Check listings." },
    { region: "India", guidance: "Sony Sports has carried Bundesliga coverage in India. Check local listings for this match." },
  ],
  "serie-a": [
    { region: "Nigeria and Africa", guidance: "SuperSport commonly carries Serie A in Nigeria. Check local listings for this match." },
    { region: "United Kingdom", guidance: "Check UK listings, as Serie A coverage has been shared between Premier Sports and TNT Sports." },
    { region: "United States", guidance: "Paramount+ carries Serie A coverage in the US." },
    { region: "India", guidance: "Check local sports listings, as Serie A rights in India change by season." },
  ],
  "ligue-1": [
    { region: "Nigeria and Africa", guidance: "Canal+ and SuperSport commonly carry Ligue 1 in Africa. Check local listings for this match." },
    { region: "United Kingdom", guidance: "Check UK listings, as Ligue 1 coverage has been carried by Premier Sports." },
    { region: "United States", guidance: "beIN Sports and beIN Sports Connect carry Ligue 1 coverage in the US." },
    { region: "India", guidance: "Check local sports listings, as Ligue 1 rights in India change by season." },
  ],
};

export function broadcasterGuide(competitionSlug: string): BroadcasterGuide {
  return GUIDES[competitionSlug] ?? [
    { region: "Nigeria and Africa", guidance: "Check SuperSport, Canal+ and local sports listings for confirmed coverage where you are." },
    { region: "United Kingdom", guidance: "Check Sky Sports, TNT Sports and Premier Sports listings for confirmed coverage." },
    { region: "United States", guidance: "Check ESPN, Paramount+, Peacock and beIN Sports listings for confirmed coverage." },
    { region: "India", guidance: "Check Star Sports, Sony Sports and JioHotstar listings for confirmed coverage." },
  ];
}

export function kickoffTimes(kickoffIso: string): { label: string; time: string }[] {
  const d = new Date(kickoffIso);
  const fmt = (timeZone: string) =>
    d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone });
  return [
    { label: "Nigeria (WAT)", time: fmt("Africa/Lagos") },
    { label: "United Kingdom", time: fmt("Europe/London") },
    { label: "US Eastern", time: fmt("America/New_York") },
    { label: "India (IST)", time: fmt("Asia/Kolkata") },
    { label: "UTC", time: fmt("UTC") },
  ];
}
