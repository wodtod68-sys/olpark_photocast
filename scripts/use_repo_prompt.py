"""깃에서 받은 프롬프트(server/forecast/config)를 내 실험실의 공용(shared) 버전으로 올린다.

  server/.venv/bin/python scripts/use_repo_prompt.py            # 바꿀 게 있으면 올린다
  server/.venv/bin/python scripts/use_repo_prompt.py --dry-run  # 무엇이 다른지만 본다

- 실험실 DB(server/lab.db)에 예전 공용 버전이 있으면 공개 화면·실험실이 그걸 쓴다. 이 명령은 설정 파일 내용을
  새 'shared vN'으로 추가한다. 예전 템플릿·실험·생성 이미지·점수는 지우지 않는다(되돌리려면 실험실에서 예전 것을 승격).
- 이미 같으면 아무것도 하지 않는다. 서버가 켜져 있어도 되고, 다음 요청부터 새 버전이 쓰인다.
"""
from __future__ import annotations
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server.lab import core, db  # noqa: E402


def main():
    dry = "--dry-run" in sys.argv
    core.seed_shared()                      # DB가 비어 있으면 설정 파일이 곧 shared v1
    files = {k: (core.FC / "config" / f).read_text(encoding="utf-8") for k, f in core.CONFIG_FILE.items()}
    sh = core.shared_template()
    diff = core.diff_texts(files, core.template_texts(sh), "깃 설정 파일", sh["name"])
    changed = {k: d for k, d in diff.items() if d}
    if not changed:
        print(f"이미 같아요. 지금 공용 버전: {sh['name']} (#{sh['id']})")
        return
    print(f"지금 공용 버전 {sh['name']}(#{sh['id']})과 깃 설정 파일이 달라요:")
    for k, d in changed.items():
        print(f"  {core.CONFIG_FILE[k]}: {sum(1 for l in d.splitlines() if l[:1] in '+-' and l[:3] not in ('+++', '---'))}줄 다름")
    if dry:
        print("(--dry-run: 바꾸지 않았어요)")
        return
    n = db.one("SELECT COUNT(*) AS n FROM templates WHERE is_shared=1")["n"]
    name = f"shared v{n + 1}"
    db.ex("INSERT INTO templates(name, owner, parent_id, templates_yaml, rules_yaml, delta_yaml, note, is_shared, created_at)"
          " VALUES (?,?,?,?,?,?,?,1,?)", (name, "repo", sh["id"], files["templates_yaml"], files["rules_yaml"],
                                         files["delta_yaml"], f"깃 설정 파일에서 올림 (이전 공용: {sh['name']})", db.now()))
    print(f"올렸어요 → {name}. 예전 기록은 그대로 있어요.")


if __name__ == "__main__":
    main()
