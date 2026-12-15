(() => {
  "use strict";

  const repo = "GES-Nightshade/clinical-practice-exam-2026";
  const cdnBase = `https://fastly.jsdelivr.net/gh/${repo}`;
  const fallbackTag = "pal-exam-v7";

  function examUrl(tag) {
    return `${cdnBase}@${tag}/pal-exam/index-afternoon.xhtml`;
  }

  function latestReleaseTag(data) {
    const versions = Array.isArray(data?.versions)
      ? data.versions
      : Object.keys(data?.versions || {});
    return versions
      .map((version) => {
        const match = /^pal-exam-v(\d+)$/.exec(version);
        return match ? { version, number: Number(match[1]) } : null;
      })
      .filter(Boolean)
      .sort((left, right) => right.number - left.number)[0]?.version;
  }

  async function resolveLatestRelease() {
    try {
      const response = await fetch(
        `https://api.github.com/repos/${repo}/releases/latest`,
        {
          cache: "no-store",
          headers: { Accept: "application/vnd.github+json" },
        },
      );
      if (response.ok) {
        const data = await response.json();
        if (/^pal-exam-v\d+$/.test(data?.tag_name || "")) return data.tag_name;
      }
    } catch (error) {
      console.warn("Unable to read the latest GitHub release.", error);
    }

    try {
      const response = await fetch(
        `https://data.jsdelivr.com/v1/package/gh/${repo}?structure=flat`,
        { cache: "no-store" },
      );
      if (response.ok) {
        const data = await response.json();
        const tag = latestReleaseTag(data);
        if (tag) return tag;
      }
    } catch (error) {
      console.warn("Unable to read jsDelivr release metadata.", error);
    }

    return fallbackTag;
  }

  async function redirectToLatestExam() {
    const latest = await resolveLatestRelease();
    window.location.replace(examUrl(latest));
  }

  redirectToLatestExam();
})();
