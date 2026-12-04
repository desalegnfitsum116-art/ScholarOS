import Sidebar from "./components/sidebar";
import "./App.css";

function App() {
  return (
    <div className="w-screen h-screen flex">
      <Sidebar />

      <main className="flex-1 p-6">
        <h1 className="text-2xl font-bold">
          Dashboard
        </h1>
      </main>
    </div>
  );
}

export default App;