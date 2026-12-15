// The demo accepts only complete phrases in the fixed T2DM study vocabulary.
// Unrecognized input must never turn into a less restrictive search.
(() => {
  const sites = {
    chennai: 'A', bengaluru: 'B', bangalore: 'B', hyderabad: 'C',
    'site a': 'A', 'site b': 'B', 'site c': 'C', 'all sites': 'all'
  };
  const filters = new Map([
    ['all', /^(?:all|all candidates|all patients|candidates|patients|cohort)$/],
    ['Match', /^(?:matches|matched|potential matches|matched candidates)$/],
    ['Verify', /^(?:verify|verification|needs verification|pending verification)$/],
    ['Failed', /^(?:failed|rule failures|failed rules|failed criteria)$/],
    ['backlog', /^(?:backlog|review backlog|chart review backlog)$/],
    ['Screen failed', /^(?:screen failed|screen failures?|screening failures?|failed screening)$/],
    ['Enrolled', /^(?:enrolled|enrollments|enrolled patients|enrolled participants)$/]
  ]);

  function parseQuery(text, currentRules) {
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('Enter a cohort description or a site question.');
    }
    let input = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.?!]$/, '');
    input = input.replace(/^(?:show(?: me)?|find|list|get) /, '');
    let site = 'all';
    input = input.replace(/ (?:at|in|for|across) (chennai|bengaluru|bangalore|hyderabad|site [abc]|all sites)$/, (_, name) => {
      site = sites[name];
      return '';
    });
    const rules = { ...currentRules };
    for (const [filter, pattern] of filters) {
      if (pattern.test(input)) return { rules, site, filter };
    }

    // Match the entire remaining request in protocol order. Windows refer only to eGFR.
    const population = /^(?:women|female(?: patients| participants)?) with (?:t2dm|type 2 diabetes(?: mellitus)?)\b/;
    const age = /^age(?:d|s)? (\d{1,3})(?: to | through | *[-–] *)(\d{1,3})(?: years(?: old)?)?\b/;
    const renal = /^egfr *(?:at least |>= *|≥ *)(\d{1,3}(?:\.\d+)?)(?: within (?:the last )?(\d{1,3}) days?)?\b/;
    const pregnancy = /^(?:a )?negative pregnancy test\b/;
    let found = false;
    for (const phrase of [population, age, renal, pregnancy]) {
      const match = input.match(phrase);
      if (!match) continue;
      found = true;
      if (phrase === age) {
        rules.minAge = Number(match[1]);
        rules.maxAge = Number(match[2]);
        if (rules.minAge < 18 || rules.maxAge > 120 || rules.minAge > rules.maxAge) {
          throw new Error('Use ages 18 to 120, with the lower age first.');
        }
      }
      if (phrase === renal) {
        rules.minEgfr = Number(match[1]);
        if (match[2]) rules.days = Number(match[2]);
        if (rules.minEgfr > 200 || rules.days < 1 || rules.days > 365) {
          throw new Error('Use an eGFR minimum from 0 to 200 and a window from 1 to 365 days.');
        }
      }
      input = input.slice(match[0].length);
      if (!input) break;
      const separator = input.match(/^(?:, *(?:and )?| (?:and )?)/);
      if (!separator || input.length === separator[0].length) break;
      input = input.slice(separator[0].length);
    }
    if (!found || input) {
      throw new Error('Unsupported request. Try “Show verification at Chennai” or “Find women with T2DM aged 30 to 65, eGFR at least 50 within 60 days, negative pregnancy test”.');
    }
    return { rules, site, filter: 'Match' };
  }

  globalThis.parseQuery = parseQuery;
})();
