import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight, Package, RefreshCw } from 'lucide-react';
import { 
  Car, Smartphone, Tv, Home as HomeIcon, Shirt, Building, Briefcase, PawPrint,
  ShoppingCart, Heart, Monitor, Laptop, Dumbbell, Baby, Gamepad2, Book, Film, 
  Music, Puzzle, TreePine, Box, Factory, FlaskConical, Watch, Camera, Headphones, Sparkles
} from 'lucide-react';
import productService from '../../services/productService';
import ProductCard from '../../components/ProductCard';

const iconMap = {
  Car: Car, Automobile: Car, Smartphone: Smartphone, 'Phones and Tablets': Smartphone,
  Tv: Tv, Electronics: Tv, Home: HomeIcon, 'Home and Office': HomeIcon, Shirt: Shirt,
  Fashion: Shirt, Building: Building, Briefcase: Briefcase, PawPrint: PawPrint,
  'Pet Supplies': PawPrint, Grocery: ShoppingCart, 'Health and Beauty': Heart,
  Computing: Laptop, 'Sporting Goods': Dumbbell, 'Baby Products': Baby,
  Gaming: Gamepad2, Books: Book, 'Movies and Music': Film, 'Musical Instruments': Music,
  'Toys and Games': Puzzle, 'Gardens and Outdoors': TreePine, Miscellaneous: Box,
  Livestock: PawPrint, 'Industrial and Scientific': Factory, Watches: Watch,
  Cameras: Camera, Audio: Headphones,
};

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingProds, setLoadingProds] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Load categories from backend
  useEffect(() => {
    const fetchCats = async () => {
      try {
        const res = await productService.getCategories();
        const data = res.data?.data || res.data || [];
        setCategories(data);
        if (data.length > 0) setActiveCategory(data[0]);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingCats(false);
      }
    };
    fetchCats();
  }, []);

  // Load products for active category
  const fetchProducts = useCallback(async () => {
    if (!activeCategory) return;
    setLoadingProds(true);
    try {
      const params = { category_id: activeCategory.id };
      if (searchQuery.trim()) params.q = searchQuery.trim();
      const res = await productService.getProducts(params);
      setProducts(res.data?.data || res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingProds(false);
    }
  }, [activeCategory, searchQuery]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchProducts();
  };

  if (loadingCats) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-185px)] md:h-[calc(100vh-200px)] min-h-[500px]">
      {/* ── LEFT SIDEBAR ── */}
      <aside className="w-[84px] sm:w-24 md:w-52 flex-shrink-0 border-r border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 overflow-y-auto hide-scrollbar pb-20 md:pb-4">
        {categories.map((cat) => {
          const isActive = activeCategory?.id === cat.id;
          const IconComponent = iconMap[cat.icon] || iconMap[cat.name] || Sparkles;
          const mobileLabel = (cat.name || '').replace(/\s+and\s+/gi, ' & ');

          return (
            <button
              key={cat.id || cat.uuid}
              onClick={() => { setActiveCategory(cat); setSearchQuery(''); }}
              className={`w-full flex flex-col md:flex-row items-center gap-1 md:gap-2.5 px-1.5 md:px-3 py-2.5 md:py-3 text-center md:text-left transition-all border-l-[3px] md:border-l-4 ${
                isActive
                  ? 'border-primary-500 bg-primary-50/90 dark:bg-primary-900/25 text-primary-700 dark:text-primary-400 font-bold'
                  : 'border-transparent text-secondary-600 dark:text-secondary-400 hover:bg-secondary-50 dark:hover:bg-secondary-800 font-medium'
              }`}
            >
              <div className={`flex items-center justify-center w-7 h-7 md:w-8 md:h-8 rounded-lg shrink-0 transition-colors ${
                isActive ? 'bg-primary-100/80 dark:bg-primary-900/40 text-primary-600 dark:text-primary-400' : ''
              }`}>
                {cat.icon && !iconMap[cat.icon] && !iconMap[cat.name] ? (
                  <span className="text-base md:text-xl leading-none">{cat.icon}</span>
                ) : (
                  <IconComponent className="w-4 h-4 md:w-5 md:h-5" />
                )}
              </div>
              <span className="md:hidden text-[10px] leading-[1.2] line-clamp-2 break-words w-full">
                {mobileLabel}
              </span>
              <span className="hidden md:inline text-xs line-clamp-1 leading-tight">
                {cat.name}
              </span>
            </button>
          );
        })}
      </aside>

      {/* ── RIGHT CONTENT ── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Search bar */}
        <div className="p-2.5 md:p-4 border-b border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900">
          <form onSubmit={handleSearch} className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-secondary-400" />
            <input
              type="text"
              placeholder={`Search in ${activeCategory?.name || 'category'}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs md:text-sm border border-secondary-200 dark:border-secondary-700 rounded-sm bg-secondary-50 dark:bg-secondary-800 text-secondary-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </form>
        </div>

        {/* Category header */}
        <div className="px-3 md:px-4 py-2.5 md:py-3 flex items-center justify-between gap-2 bg-white dark:bg-secondary-900 border-b border-secondary-100 dark:border-secondary-800">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-base md:text-xl shrink-0">{activeCategory?.icon || '🛒'}</span>
            <h2 className="font-bold text-secondary-900 dark:text-white text-sm md:text-base truncate">{activeCategory?.name}</h2>
          </div>
          <Link
            to={`/products?category=${activeCategory?.slug || activeCategory?.id}`}
            className="text-[11px] md:text-xs font-bold text-primary-600 dark:text-primary-400 flex items-center gap-0.5 hover:underline uppercase tracking-wider shrink-0"
          >
            See All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Dynamic Content (Subcategories + Products) */}
        <div className="flex-1 overflow-y-auto bg-secondary-50 dark:bg-secondary-950 p-2 md:p-4 pb-28 md:pb-6 space-y-3">
          {/* Subcategories: only shown when the active category actually has children */}
          {Array.isArray(activeCategory?.children) && activeCategory.children.length > 0 && (
            <div className="space-y-2.5">
              {/* Row of subcategory chips */}
              <div className="bg-white dark:bg-secondary-900 rounded-sm border border-secondary-100 dark:border-secondary-800 p-2.5 md:p-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-secondary-500 dark:text-secondary-400">
                    Subcategories
                  </h3>
                  <Link
                    to={`/products?category=${activeCategory?.slug || activeCategory?.id}`}
                    className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline uppercase"
                  >
                    See all
                  </Link>
                </div>
                <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                  {activeCategory.children.map((subCategory) => (
                    <Link
                      key={subCategory.id || subCategory.uuid}
                      to={`/products?category=${subCategory.slug || subCategory.id}`}
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-secondary-50 dark:bg-secondary-800 text-secondary-700 dark:text-secondary-200 border border-secondary-200 dark:border-secondary-700 hover:border-primary-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                    >
                      <span>{subCategory.name}</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Grouped sub-subcategories (only for subcategories that actually have children) */}
              {activeCategory.children
                .filter((sub) => Array.isArray(sub.children) && sub.children.length > 0)
                .map((subCategory) => (
                  <div key={subCategory.id || subCategory.uuid} className="bg-white dark:bg-secondary-900 rounded-sm overflow-hidden shadow-sm border border-secondary-100 dark:border-secondary-800">
                    <div className="px-3 py-2 border-b border-secondary-100 dark:border-secondary-800 flex items-center justify-between">
                      <h3 className="font-bold text-secondary-800 dark:text-secondary-100 text-xs uppercase tracking-wider truncate">
                        {subCategory.name}
                      </h3>
                      <Link
                        to={`/products?category=${subCategory.slug || subCategory.id}`}
                        className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline uppercase shrink-0"
                      >
                        See all
                      </Link>
                    </div>
                    <div className="p-3 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                      {subCategory.children.map((subSub) => {
                        const IconComponent = iconMap[subSub.icon] || iconMap[subSub.name] || Sparkles;
                        return (
                          <Link
                            key={subSub.id || subSub.uuid}
                            to={`/products?category=${subSub.slug || subSub.id}`}
                            className="flex flex-col items-center group text-center"
                          >
                            <div className="w-14 h-14 md:w-20 md:h-20 bg-secondary-50 dark:bg-secondary-800 rounded-sm flex items-center justify-center mb-1.5 group-hover:bg-primary-50 dark:group-hover:bg-primary-900/20 transition-colors border border-transparent group-hover:border-primary-200">
                              {subSub.image ? (
                                <img src={subSub.image} alt={subSub.name} className="w-full h-full object-contain p-1.5" loading="lazy" />
                              ) : subSub.icon && !iconMap[subSub.icon] && !iconMap[subSub.name] ? (
                                <span className="text-xl">{subSub.icon}</span>
                              ) : (
                                <IconComponent className="w-6 h-6 text-secondary-400 group-hover:text-primary-500 transition-colors" />
                              )}
                            </div>
                            <span className="text-[11px] font-medium text-secondary-700 dark:text-secondary-300 group-hover:text-primary-600 line-clamp-2 leading-tight">
                              {subSub.name}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* Category Products Grid */}
          <div className="space-y-3">
            {loadingProds ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="animate-pulse bg-white dark:bg-secondary-900 rounded-sm p-2.5 border border-secondary-100 dark:border-secondary-800 space-y-2">
                    <div className="aspect-square bg-secondary-200 dark:bg-secondary-700 rounded-sm" />
                    <div className="h-3 bg-secondary-200 dark:bg-secondary-700 rounded w-5/6" />
                    <div className="h-3 bg-secondary-200 dark:bg-secondary-700 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-secondary-400">
                <Package className="w-10 h-10 mb-2 opacity-50" />
                <p className="text-sm">No products in this category yet.</p>
                <p className="text-xs mt-1">Try searching or check another category.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-1.5 md:gap-2">
                {products.map((product) => (
                  <ProductCard key={product.id || product.uuid} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Categories;
export { Categories };
