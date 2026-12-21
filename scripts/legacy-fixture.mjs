// Run regression tests against retired code without exposing another game URL.
export function legacyFixture(entry = 'main') {
  return {
    name: 'legacy-fixture',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace('<body class="story">', '<body>')
          .replace('prepareProfile({ story: true })', 'prepareProfile()')
          .replace("import('./chapter.js')", "import('./" + entry + ".js')");
      },
    },
  };
}
