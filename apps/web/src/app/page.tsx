import { Suspense } from 'react';
import { LoginForm } from '../components/login-form';

/** booking.campuskoreskole.dk – "Elevlogin" in the website menu and "Book køretid" links land here. */
export default function StudentLoginPage() {
  return (
    <Suspense>
      <LoginForm portal="student" />
    </Suspense>
  );
}
