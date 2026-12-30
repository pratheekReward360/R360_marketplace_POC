"use client";

import { Search as SearchIcon, User, ChevronDown } from "lucide-react";
import { useContent } from "@/Provider/ContentProvider";

const SearchLoginSection = ({
  isLoggedIn,
  setIsModalOpen,
  setDropdownOpen,
  dropdownOpen,
  handleLogout,
}: {
  isLoggedIn: boolean;
  setIsModalOpen: (open: boolean) => void;
  setDropdownOpen: (prev: (val: boolean) => boolean) => void;
  dropdownOpen: boolean;
  handleLogout: () => void;
}) => {
  const { t } = useContent();
  return (
    <div className="flex items-center gap-4 lg:gap-8 pr-4 lg:pr-8 xl:pr-16 pt-5 flex-1 min-w-0 justify-start">
      {/* Search Bar */}
      <div className="flex-grow max-w-[700px] min-w-[200px]">
        <div className="flex items-center bg-gray-100 rounded-md px-3 py-2 h-[40px] shadow-sm">
          <SearchIcon size={16} className="text-gray-500 flex-shrink-0" />
          <input
            type="text"
            placeholder={t("common", "search.placeholder")}
            className="ml-2 bg-transparent outline-none focus:outline-none w-full text-sm placeholder-gray-400"
          />
        </div>
      </div>

      {/* Login / User Dropdown */}
      <div className="flex-shrink-0 relative">
        {!isLoggedIn ? (
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-[#9D1453] text-white text-sm px-4 py-2 rounded-md hover:opacity-90 min-w-[84px]"
          >
            {t("common", "buttons.login")}
          </button>
        ) : (
          <>
            <button
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="flex items-center gap-2 px-4 py-2 bg-[#9D1453] text-white rounded-md hover:opacity-90"
            >
              <User size={16} />
              <ChevronDown size={16} />
            </button>
            {dropdownOpen && (
              <div className="absolute right-0 mt-2 bg-white border shadow rounded-md z-50 min-w-[100px]">
                <button
                  onClick={handleLogout}
                  className="block w-full text-left px-4 py-2 hover:bg-gray-100"
                >
                  {t("common", "buttons.logout")}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default SearchLoginSection;
