import logo from "../assets/scholaros-light-logo.png";

function Sidebar() {
  return (
    <aside className="w-60 h-screen shrink-0 bg-gray-700 flex flex-col items-start">
      <img
        src={logo}
        className="w-40 h-auto block mt-0"
        alt="ScholarOS"
      />
    </aside>
  );
}

export default Sidebar;