/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // This repo merges feature branches with `--no-ff` and a `merge: <what and
    // why>` subject (see CONTRIBUTING). config-conventional only exempts git's
    // own default "Merge branch ..." wording, so without `merge` in the type
    // list the commit-msg hook rejects every deliberate merge commit.
    "type-enum": [
      2,
      "always",
      [
        "build",
        "chore",
        "ci",
        "docs",
        "feat",
        "fix",
        "merge",
        "perf",
        "refactor",
        "revert",
        "style",
        "test",
      ],
    ],
  },
};
