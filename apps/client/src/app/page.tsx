export default function Home() {
  return (
    <main style={{padding: 32}}>
      <h1>Task Manager</h1>
      <p>Welcome. Please sign in.</p>
      <a href="http://localhost:3001/v1/auth/google/login">Sign in with Google</a>
    </main>
  );
}
