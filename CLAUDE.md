
## 모델 운영 규칙

- 메인 모델: Sonnet (`.claude/settings.json`의 `model`)
- 조언자: Opus (`/advisor opus`)
- 서브에이전트: Haiku (`CLAUDE_CODE_SUBAGENT_MODEL=haiku`, `..._FORCE=1`)
- Opus 조언자는 다음 세 경우에만 부른다: 방향을 정하기 전, 같은 에러가 반복될 때, 작업을 끝내기 직전 검토.
