import React from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ChevronDownIcon, CheckIcon } from "@heroicons/react/20/solid";

const ACCENTS = {
  teal: {
    focus: "focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-100",
    open: "data-[open]:border-teal-400 data-[open]:bg-white data-[open]:ring-2 data-[open]:ring-teal-100",
    chevronOpen: "group-data-[open]:text-teal-500",
    itemActive: "data-[focus]:bg-teal-50 data-[focus]:text-teal-700",
    check: "text-teal-500",
    selected: "text-teal-600",
  },
  red: {
    focus: "focus:border-red-400 focus:bg-white focus:ring-2 focus:ring-red-100",
    open: "data-[open]:border-red-400 data-[open]:bg-white data-[open]:ring-2 data-[open]:ring-red-100",
    chevronOpen: "group-data-[open]:text-red-500",
    itemActive: "data-[focus]:bg-red-50 data-[focus]:text-red-700",
    check: "text-red-500",
    selected: "text-red-600",
  },
};

const SIZES = {
  xs: "text-xs py-2 pl-3 pr-2.5 gap-1.5",
  sm: "text-sm py-2 pl-3 pr-2.5 gap-2",
};

export default function Select({
  value,
  onChange,
  options,
  placeholder = "Select…",
  icon,
  accent = "teal",
  size = "sm",
  className = "",
}) {
  const a = ACCENTS[accent] || ACCENTS.teal;
  const selected = options.find((o) => o.value === value);

  return (
    <Menu as="div" className={`group relative inline-block flex-shrink-0 ${className}`}>
      <MenuButton
        className={`inline-flex w-full items-center rounded-lg border border-gray-200 bg-gray-50 font-medium text-gray-700 outline-none transition-all ${a.focus} ${a.open} ${SIZES[size]}`}
      >
        {icon && <span className="flex flex-shrink-0 items-center text-gray-400">{icon}</span>}
        <span className={`flex-1 truncate text-left ${!value ? "text-gray-500" : ""}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`ml-1.5 size-4 flex-shrink-0 text-gray-400 transition-transform duration-200 group-data-[open]:rotate-180 ${a.chevronOpen}`}
        />
      </MenuButton>

      <MenuItems
        transition
        anchor="bottom start"
        className="z-50 mt-1.5 max-h-64 w-max min-w-[9rem] overflow-y-auto rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/5 outline-none transition data-[closed]:scale-95 data-[closed]:opacity-0 data-[enter]:duration-100 data-[enter]:ease-out data-[leave]:duration-75 data-[leave]:ease-in"
      >
        {options.map((opt) => (
          <MenuItem key={opt.value}>
            <button
              type="button"
              onClick={() => onChange(opt.value)}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-gray-700 outline-none whitespace-nowrap ${a.itemActive} ${
                opt.value === value ? `font-semibold ${a.selected}` : ""
              }`}
            >
              <span className="flex-1 truncate">{opt.label}</span>
              {opt.value === value && <CheckIcon className={`size-4 flex-shrink-0 ${a.check}`} />}
            </button>
          </MenuItem>
        ))}
      </MenuItems>
    </Menu>
  );
}
