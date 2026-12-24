import { MotionConfig } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'

const LibraryPage = lazy(() => import('./library/LibraryPage'))

// The Living Library is the whole site. Addresses from the earlier one still work: a case study opens its book,
// and anything else leads to the front door.
export default function App() {
  return (
    // reducedMotion="user" turns transform animations into instant changes for visitors who ask for less motion.
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route
          path="/"
          element={
            <Suspense fallback={<div className="fixed inset-0 bg-[#241c16]" />}>
              <LibraryPage />
            </Suspense>
          }
        />
        <Route path="/projects/:slug" element={<ToBook />} />
        <Route path="*" element={<ToFrontDoor />} />
      </Routes>
    </MotionConfig>
  )
}

function ToBook() {
  const { slug = '' } = useParams()
  return <Navigate to={`/?book=${encodeURIComponent(slug)}`} replace />
}

function ToFrontDoor() {
  const { search } = useLocation()
  return <Navigate to={`/${search}`} replace />
}
