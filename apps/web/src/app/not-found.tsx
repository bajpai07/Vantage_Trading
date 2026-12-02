import Link from 'next/link';
import { Footer } from '../components/footer';

export default function NotFound() {
  return (
    <>
      <main
        id="main"
        className="glow-top mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 text-center"
      >
        <div className="card fade-up px-6 py-10">
          <p aria-hidden="true" className="grad-text text-[56px] font-semibold tracking-[-0.04em]">
            404
          </p>
          <h1 className="mt-1 text-[20px] font-semibold text-text-0">Page not found</h1>
          <p className="mt-2 text-text-2">That page does not exist.</p>
          <p className="mt-6">
            <Link href="/portfolio" className="btn btn-primary">
              Go to your portfolio
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
