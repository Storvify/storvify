import { Redirect } from 'expo-router';

// Android-redirect fra Apple-login lander her (storvify://auth).
export default function Auth() {
  return <Redirect href="/" />;
}
