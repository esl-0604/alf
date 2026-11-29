// Synthetic fixtures only. These are not ALF's own requirements or approvals.
export const sampleName = 'Orbit 북마크';

export function initialDrafts(withSample) {
  if (!withSample) return {
    urs: { purpose: '', users: '', scenario: '', categories: [], items: [] },
    syrs: { ursRef: '', categories: [], items: [] },
    arch: { syrsRef: '', boundary: '', components: [] },
  };
  return {
    urs: {
      purpose: '개인이 보관한 웹주소를 다시 열고 정리한다.',
      users: '웹에서 참고 링크를 모으는 개인 사용자',
      scenario: '처음 쓰는 사용자가 링크를 저장하고 목록에서 다시 찾는다.',
      categories: [{ id: 'U-SAVE', name: '링크 저장' }, { id: 'U-LIST', name: '다시 찾기' }],
      items: [
        { id: 'UR-01', title: '웹주소를 보관한다', category: 'U-SAVE', context: '사용 중에 참고할 페이지를 만났다.', outcome: '제목과 주소를 보관한다.', acceptance: '유효한 제목과 주소를 저장한 뒤 목록에 항목이 나타난다.' },
        { id: 'UR-02', title: '보관한 링크를 다시 찾는다', category: 'U-LIST', context: '이전에 저장한 페이지를 다시 보고 싶다.', outcome: '보관 목록에서 원래 주소를 찾는다.', acceptance: '다시 접속해도 이전 항목의 제목과 원래 주소를 확인할 수 있다.' },
      ],
    },
    syrs: {
      ursRef: '', categories: [{ id: 'S-BOOK', name: '북마크 기록' }, { id: 'S-READ', name: '목록 제공' }],
      items: [
        { id: 'SR-01', title: '북마크를 저장한다', category: 'S-BOOK', ursIds: ['UR-01'], condition: '빈 제목이 아닌 웹주소 저장 요청을 받는다.', behavior: '입력한 제목과 주소를 하나의 항목으로 기록한다.', method: '유효 입력 후 목록에 제목과 주소가 저장되었는지 대조한다.' },
        { id: 'SR-02', title: '이전 북마크를 조회한다', category: 'S-READ', ursIds: ['UR-02'], condition: '저장한 항목을 다시 접속해 요청한다.', behavior: '보관된 제목과 주소를 변형하지 않고 제공한다.', method: '재접속 후 동일한 제목과 원래 주소를 대조한다.' },
      ],
    },
    arch: {
      syrsRef: '', boundary: 'Orbit의 북마크 화면과 내부 기록이다. 외부 웹사이트를 대신 실행하지 않는다.',
      components: [
        { id: 'UX-01', name: '북마크 화면', responsibility: '목록과 주소 표시', interfaces: 'CORE-01의 북마크 조회 결과를 화면으로 표시한다.', syrsIds: ['SR-02'] },
        { id: 'CORE-01', name: '북마크 기록', responsibility: '제목과 주소 저장 및 조회', interfaces: '저장 명령과 조회 요청을 받아 제목과 주소를 반환한다.', syrsIds: ['SR-01', 'SR-02'] },
      ],
    },
  };
}
