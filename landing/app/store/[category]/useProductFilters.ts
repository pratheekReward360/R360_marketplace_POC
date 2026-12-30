import { ProductListingFilters, SortBy } from "@/common/cmsEntities/productEntities";
import { create } from "zustand";

type FilterSectionKey = "categories" | "brands" | "priceRange";

interface ProductFiltersStore {
  filters: ProductListingFilters;
  selectedCategories: Set<string>;
  selectedBrands: Set<string>;
  priceRange?: [number, number];
  filterSections: Record<FilterSectionKey, boolean>;
  lastCategorySlug?: string;

  setFilters: (newFilters: Partial<ProductListingFilters>, noPageReset?: boolean) => void;
  clearFilters: () => void;
  setFilterSection: (section: FilterSectionKey, isOpen: boolean) => void;
  toggleFilterSection: (section: FilterSectionKey) => void;
  setLastCategorySlug: (categorySlug: string) => void;

  toggleSelectedCategory: (category: string) => void;
  toggleSelectedBrand: (brand: string) => void;
  setPriceRange: (range: [number, number]) => void;
}

const defaultFilters: ProductListingFilters = {
  page: 1,
  perPage: 12,
  sortBy: SortBy.relevance,
};

const defaultFilterSections: Record<FilterSectionKey, boolean> = {
  categories: false,
  brands: false,
  priceRange: true,
};

export const useProductFilters = create<ProductFiltersStore>((set) => ({
  filters: defaultFilters,
  selectedCategories: new Set<string>(),
  selectedBrands: new Set<string>(),
  priceRange: undefined,
  filterSections: defaultFilterSections,
  lastCategorySlug: undefined,

  setFilters: (newFilters, noPageReset = false) =>
    set((state) => ({
      filters: {
        ...state.filters,
        page: noPageReset ? state.filters.page : 1,
        ...newFilters,
      },
    })),

  clearFilters: () =>
    set({
      filters: defaultFilters,
      selectedCategories: new Set(),
      selectedBrands: new Set(),
      priceRange: undefined,
      filterSections: defaultFilterSections,
    }),
  setLastCategorySlug: (categorySlug) => set({ lastCategorySlug: categorySlug }),

  setFilterSection: (section, isOpen) =>
    set((state) => ({
      filterSections: {
        ...state.filterSections,
        [section]: isOpen,
      },
    })),

  toggleFilterSection: (section) =>
    set((state) => ({
      filterSections: {
        ...state.filterSections,
        [section]: !state.filterSections[section],
      },
    })),

  toggleSelectedCategory: (category) =>
    set((state) => {
      const newSet = new Set(state.selectedCategories);
      if (newSet.has(category)) {
        newSet.delete(category);
      } else {
        newSet.add(category);
      }
      return { selectedCategories: newSet };
    }),

  toggleSelectedBrand: (brand) =>
    set((state) => {
      const newSet = new Set(state.selectedBrands);
      if (newSet.has(brand)) {
        newSet.delete(brand);
      } else {
        newSet.add(brand);
      }
      return { selectedBrands: newSet };
    }),

  setPriceRange: (range) => set({ priceRange: range }),
}));
