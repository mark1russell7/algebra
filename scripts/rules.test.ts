/**
 * The tests of the checks of `rules.ts`. Each check passes on the files of the repository and fails on a planted
 * mutant of them.
 *
 * @packageDocumentation
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { jobsOf, noReservedName, packageFiles, RESERVED_NAME, studyFindsDumps, studyHasSecondStart, studyOpensNoPullRequest, studyReportsFailure } from "./rules.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const study = readFileSync(new URL("../.github/workflows/study-monthly.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");

describe("the monthly study opens no pull request", () => {
  it("passes on study-monthly.yml", () => {
    assert.deepEqual(studyOpensNoPullRequest(study), []);
  });

  it("fails when a step opens a pull request, or a job can write pull requests", () => {
    const opens = study.replace("gh issue create -R \"$REPO\" --label", "gh pr create -R \"$REPO\" --label");
    assert.notEqual(opens, study);
    assert.equal(studyOpensNoPullRequest(opens).length, 1);
    const writes = study.replace("      contents: write\n", "      contents: write\n      pull-requests: write\n");
    assert.notEqual(writes, study);
    assert.equal(studyOpensNoPullRequest(writes).length, 1);
  });

  it("does not count a comment", () => {
    assert.deepEqual(studyOpensNoPullRequest("# gh pr create\njobs:\n  a:\n    # pull-requests: write\n"), []);
  });
});

describe("the job report of the monthly study opens an issue on a failure", () => {
  it("passes on study-monthly.yml, whose report needs each other job", () => {
    assert.deepEqual(studyReportsFailure(study), []);
    assert.ok(jobsOf(study).size >= 8);
  });

  it("fails when the report opens no issue, runs on each result, or misses a job", () => {
    const noIssue = study.replace(/gh issue create -R "\$REPO" --title "The monthly study failed"/, 'echo "The monthly study failed"');
    assert.notEqual(noIssue, study);
    assert.deepEqual(studyReportsFailure(noIssue), ["the job report does not run gh issue create"]);
    const always = study.replace("    if: failure()\n", "    if: always()\n");
    assert.notEqual(always, study);
    assert.deepEqual(studyReportsFailure(always), ["the job report does not have if: failure()"]);
    const missing = study.replace("needs: [plan, census-highways, census-packing, bench, bench-bigfloat, refresh, branch, issue]", "needs: [plan, refresh, branch, issue]");
    assert.notEqual(missing, study);
    assert.equal(studyReportsFailure(missing).length, 4);
    assert.deepEqual(studyReportsFailure("jobs:\n  plan:\n    runs-on: ubuntu-latest\n"), ["the workflow has no job report"]);
  });
});

describe("no package takes the name of the timer algebra", () => {
  it("passes on each package.json of the repository", () => {
    const files = packageFiles(root);
    assert.ok(files.length > 10);
    assert.deepEqual(noReservedName(files), []);
  });

  it("fails on a planted package.json with the reserved name", () => {
    const planted = { path: "packages/planted/package.json", text: JSON.stringify({ name: RESERVED_NAME }) };
    assert.deepEqual(noReservedName([...packageFiles(root), planted]), [`packages/planted/package.json: the package takes the name ${RESERVED_NAME}`]);
  });
});

describe("one failed run of the study does not stop the site", () => {
  const cron = /cron: "48 6 [^"]*"/;

  it("passes on study-monthly.yml", () => {
    assert.deepEqual(studyHasSecondStart(study), []);
  });

  it("fails on one start in a month, also when the line names one day two times", () => {
    for (const days of ["4", "4,4"]) {
      const single = study.replace(cron, `cron: "48 6 ${days} * *"`);
      assert.notEqual(single, study);
      assert.deepEqual(studyHasSecondStart(single), ["the study starts on 1 day(s) of a month, so one failed run stops the site"]);
    }
    assert.equal(studyHasSecondStart("on:\n  workflow_dispatch:\n").length, 1);
  });

  it("fails on a day or a month that leaves a month with no start", () => {
    for (const fields of ["4,31 * *", "4,18 1-6 *", "4,18 * 1"]) {
      const gap = study.replace(cron, `cron: "48 6 ${fields}"`);
      assert.notEqual(gap, study);
      assert.match(studyHasSecondStart(gap)[0] ?? "", /does not name days from 1 to 28 of each month/);
    }
  });

  it("reads two schedule lines as two starts", () => {
    assert.deepEqual(studyHasSecondStart('on:\n  schedule:\n    - cron: "48 6 4 * *"\n    - cron: "48 6 18 * *"\n'), []);
  });
});

describe("the monthly study finds its dumps", () => {
  it("passes on study-monthly.yml", () => {
    assert.deepEqual(studyFindsDumps(study), []);
  });

  it("fails when highways goes back to the rule run", () => {
    const strict = study.replace("predicate-dump- jobs ", "predicate-dump- run ");
    assert.notEqual(strict, study);
    assert.deepEqual(studyFindsDumps(strict), ["the study does not take a highways dump run by the rule jobs"]);
  });

  it("fails when a run that did not succeed skips the check of the dump jobs", () => {
    const loose = study.replace('passed "$set" "$jobs" || ok=0', "true");
    assert.notEqual(loose, study);
    assert.deepEqual(studyFindsDumps(loose), ["the study does not check the dump job of each set in a run that did not succeed"]);
  });

  it("fails on an empty list of sets and on the set dense-board", () => {
    const empty = study.replace(/HIGHWAYS_SETS: '\[.*\]'/, "HIGHWAYS_SETS: '[]'");
    assert.notEqual(empty, study);
    assert.deepEqual(studyFindsDumps(empty), ["HIGHWAYS_SETS is not a list with a set"]);
    const dense = study.replace('"screen-v3"]', '"screen-v3","dense-board"]');
    assert.notEqual(dense, study);
    assert.equal(studyFindsDumps(dense).length, 1);
  });

  it("ignores the same words in a comment", () => {
    assert.ok(studyFindsDumps("# newest mark1russell7/highways predicate-dump.yml predicate-dump- jobs \"${sets[@]}\"\n").length >= 2);
  });
});
