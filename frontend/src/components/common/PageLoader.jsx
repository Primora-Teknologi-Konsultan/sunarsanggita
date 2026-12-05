import LoadingSpinner from './LoadingSpinner'

// Mount only around a real asynchronous initialization, never as a timed splash.
export default function PageLoader({ label = 'Memuat aplikasi...' }) {
  return <main className="page-loader" aria-busy="true"><div role="status"><LoadingSpinner size={32} /><p>{label}</p></div></main>
}
