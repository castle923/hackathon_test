import { useEffect, useState } from 'react';
import { ROUTES, parseHash, type Route } from './route';

function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

// P1·P3 화면이 들어오기 전 자리. 통합 작업(P4)에서 실제 페이지로 교체한다.
function Placeholder({ title }: { title: string }) {
  return (
    <section className="placeholder">
      <h2>{title}</h2>
      <p>준비 중인 화면입니다.</p>
    </section>
  );
}

export default function App() {
  const route = useHashRoute();
  return (
    <div className="app">
      <header className="app-header">
        <h1 className="brand">문자 지킴이</h1>
        <nav aria-label="주요 메뉴" className="tabs">
          {ROUTES.map((r) => (
            <a key={r.route} href={r.hash} className="tab" aria-current={route === r.route ? 'page' : undefined}>
              {r.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="app-main">
        {route === 'check' && <Placeholder title="문자 검사" />}
        {route === 'history' && <Placeholder title="검사 기록" />}
        {route === 'stats' && <Placeholder title="통계" />}
      </main>
      <footer className="app-footer">
        참고용 결과입니다. 최종 확인은 공식 기관에서 하세요 · 경찰 112 · 금융감독원 1332 · 불법스팸 118
      </footer>
    </div>
  );
}
