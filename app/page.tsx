"use client";
import React, { useState, useEffect, useCallback, useMemo } from 'react';

// --- Type Definitions for Data and State ---

interface Rating {
    rate: number;
    count: number;
}

interface Product {
    id: number;
    title: string;
    price: number;
    description: string;
    category: string;
    image: string;
    rating: Rating;
}

interface CartItem extends Product {
    quantity: number;
}

type Page = 'home' | 'product' | 'cart';

// --- Simulated Axios Interface using native Fetch ---

const FAKESTORE_API_URL = 'https://fakestoreapi.com/products';

/**
 * Mocks the structure and behavior of an Axios GET call.
 * Implements exponential backoff for robustness.
 */
const mockAxios = {
    get: async (url: string) => {
        let attempts = 0;
        const maxAttempts = 5;
        let delay = 1000;
        let response;
        
        while (attempts < maxAttempts) {
            try {
                response = await fetch(url);
                if (response.ok) {
                    break; // Success
                }
            } catch (e) {
                // Network error, try again
            }

            attempts++;
            if (attempts < maxAttempts) {
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2; // Exponential backoff
            }
        }

        if (!response || !response.ok) {
            throw new Error(`HTTP error! status: ${response ? response.status : 'Unknown'}`);
        }

        const data = await response.json();
        return { data };
    },
};


// --- Utility Components (Icons & Helpers) ---

const SearchIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg {...props} className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
    </svg>
);

const CartIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg {...props} className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path>
    </svg>
);

const MenuIcon = (props: React.SVGProps<SVGSVGElement> & { isOpen: boolean }) => (
    <svg {...props} className="w-6 h-6 text-gray-700 transition duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={props.isOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}></path>
    </svg>
);

const StarIcon = ({ filled = false }: { filled: boolean }) => (
    <svg
        className={`w-4 h-4 ${filled ? 'text-yellow-400' : 'text-gray-300'}`}
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
    >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.63-.921 1.93 0l2.365 7.27a1 1 0 00.95.69h7.643c.969 0 1.371 1.24.588 1.839l-6.195 4.5a1 1 0 00-.363 1.118l2.365 7.27c.3.921-.755 1.688-1.538 1.118l-6.195-4.5a1 1 0 00-1.175 0l-6.195 4.5c-.783.57-1.838-.197-1.538-1.118l2.365-7.27a1 1 0 00-.363-1.118l-6.195-4.5c-.783-.599-.381-1.839.588-1.839h7.643a1 1 0 00.95-.69l2.365-7.27z"></path>
    </svg>
);

const RatingDisplay: React.FC<{ rating: Rating, centered?: boolean }> = ({ rating, centered = false }) => {
    const fullStars = Math.floor(rating.rate);
    const containerClasses = centered ? 'justify-center' : '';
    
    return (
        <div className={`flex items-center space-x-1 ${containerClasses}`}>
            <div className="flex">
                {[...Array(5)].map((_, i) => (
                    <div key={i}>
                        {i < fullStars ? (
                            <StarIcon filled={true} />
                        ) : (
                            <StarIcon filled={false} />
                        )}
                    </div>
                ))}
            </div>
            <span className="text-xs font-medium text-gray-600">
                {rating.rate.toFixed(1)} <span className="text-gray-400">({rating.count})</span>
            </span>
        </div>
    );
};


// --- Search Bar Component with Suggestive Functionality ---

interface SearchBarProps {
    products: Product[];
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    goToProduct: (product: Product) => void;
    isMobile: boolean;
}

const SearchBar: React.FC<SearchBarProps> = ({ products, searchTerm, setSearchTerm, goToProduct, isMobile }) => {
    const [isFocused, setIsFocused] = useState(false);
    const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);

    // Sync local state with global state (needed for when search is cleared by navigating home)
    useEffect(() => {
        setLocalSearchTerm(searchTerm);
    }, [searchTerm]);

    // Update global search state on every keystroke
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newTerm = e.target.value;
        setLocalSearchTerm(newTerm);
        setSearchTerm(newTerm);
    };

    // Filter products and categories for suggestions
    const { productSuggestions, categorySuggestions } = useMemo(() => {
        if (!localSearchTerm || localSearchTerm.length < 2) return { productSuggestions: [], categorySuggestions: [] };

        const lowerCaseTerm = localSearchTerm.toLowerCase();
        
        // 1. Product Suggestions (Title Match)
        const productMatches = products.filter(p => 
            p.title.toLowerCase().includes(lowerCaseTerm)
        ).slice(0, 5); // Limit to 5 products

        // 2. Category Suggestions
        const uniqueCategories = Array.from(new Set(products.map(p => p.category.toLowerCase())))
            .filter(cat => cat.includes(lowerCaseTerm))
            .map(cat => cat.charAt(0).toUpperCase() + cat.slice(1));
        
        return { 
            productSuggestions: productMatches, 
            categorySuggestions: uniqueCategories.slice(0, 3) 
        };
    }, [products, localSearchTerm]);

    const showSuggestions = isFocused && localSearchTerm.length >= 2;

    const handleSuggestionClick = (product: Product) => {
        goToProduct(product);
        setIsFocused(false);
    };

    const handleCategoryClick = (category: string) => {
        setSearchTerm(category);
        setLocalSearchTerm(category);
        setIsFocused(false);
    };

    const fallbackImageUrl = `https://placehold.co/40x40/f3f4f6/1f2937?text=I`;


    return (
        <div 
            className={`relative ${isMobile ? 'w-full' : 'w-full max-w-xl'}`} 
            // Use onBlur to hide suggestions, with a small delay to allow clicking on suggestions
            onBlur={() => setTimeout(() => setIsFocused(false), 150)} 
            onFocus={() => setIsFocused(true)}
        >
            {/* Search Icon inside the input field */}
           
            <input
                type="text"
                placeholder="Search products or categories..."
                value={localSearchTerm}
                onChange={handleInputChange}
                className={`w-full pl-10 pr-4 py-2 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 text-sm shadow-sm ${isMobile ? 'text-base' : ''}`}
            />

            {/* Suggestion Dropdown */}
            {showSuggestions && (
                <div className="absolute top-full mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-2xl z-40 overflow-hidden">
                    
                    {productSuggestions.length > 0 && (
                        <>
                            <div className="p-3 text-xs font-semibold uppercase text-gray-500 border-b border-gray-100">Products ({productSuggestions.length})</div>
                            <div className="divide-y divide-gray-100">
                                {productSuggestions.map(product => (
                                    <button 
                                        key={product.id}
                                        onMouseDown={() => handleSuggestionClick(product)} // Use onMouseDown to prevent blur event firing
                                        className="flex items-center w-full p-3 text-left hover:bg-gray-50 transition"
                                    >
                                        <img 
                                            src={product.image} 
                                            alt={product.title} 
                                            className="w-8 h-8 object-contain mr-3 rounded-md border border-gray-100 p-0.5"
                                            onError={(e) => { (e.target as HTMLImageElement).src = fallbackImageUrl }}
                                        />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-gray-800 line-clamp-1">{product.title}</p>
                                            <p className="text-xs text-orange-600 font-semibold mt-0.5">${product.price.toFixed(2)}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}

                    {categorySuggestions.length > 0 && (
                        <>
                            <div className="p-3 text-xs font-semibold uppercase text-gray-500 border-t border-gray-100">Categories</div>
                            <div className="grid grid-cols-2 p-2 gap-1 bg-gray-50">
                                {categorySuggestions.map(category => (
                                    <button 
                                        key={category}
                                        onMouseDown={() => handleCategoryClick(category)}
                                        className="text-xs font-medium text-gray-700 bg-white hover:bg-orange-50 rounded-lg py-2 px-3 border border-gray-200 transition"
                                    >
                                        <span className="text-orange-600 font-semibold mr-1">#</span>{category}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                    
                    {productSuggestions.length === 0 && categorySuggestions.length === 0 && (
                         <div className="p-4 text-center text-sm text-gray-500">
                             No matching products or categories found.
                         </div>
                    )}
                </div>
            )}
        </div>
    );
};


// --- Page Components (Nested for Single-File Constraint) ---

interface ProductDetailProps {
    product: Product;
    goToHome: () => void;
    addToCart: (product: Product) => void;
    showNotification: (message: string) => void;
}

const ProductDetail: React.FC<ProductDetailProps> = ({ product, goToHome, addToCart, showNotification }) => {
    const handleAddToCart = () => {
        addToCart(product);
    };
    
    // Fallback image in case the API image fails to load
    const fallbackImageUrl = `https://placehold.co/800x800/f3f4f6/1f2937?text=Image+Not+Found`;

    // --- Utility Components (Icons & Helpers) ---
    const StarIcon = ({ filled = false }: { filled: boolean }) => (
        <svg
            className={`w-4 h-4 ${filled ? 'text-yellow-400' : 'text-gray-300'}`}
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
        >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.63-.921 1.93 0l2.365 7.27a1 1 0 00.95.69h7.643c.969 0 1.371 1.24.588 1.839l-6.195 4.5a1 1 0 00-.363 1.118l2.365 7.27c.3.921-.755 1.688-1.538 1.118l-6.195-4.5a1 1 0 00-1.175 0l-6.195 4.5c-.783.57-1.838-.197-1.538-1.118l2.365-7.27a1 1 0 00-.363-1.118l-6.195-4.5c-.783-.599-.381-1.839.588-1.839h7.643a1 1 0 00.95-.69l2.365-7.27z"></path>
        </svg>
    );
    const RatingDisplay: React.FC<{ rating: Rating, centered?: boolean }> = ({ rating, centered = false }) => {
        const fullStars = Math.floor(rating.rate);
        const containerClasses = centered ? 'justify-center' : '';
        
        return (
            <div className={`flex items-center space-x-1 ${containerClasses}`}>
                <div className="flex">
                    {[...Array(5)].map((_, i) => (
                        <div key={i}>
                            {i < fullStars ? (
                                <StarIcon filled={true} />
                            ) : (
                                <StarIcon filled={false} />
                            )}
                        </div>
                    ))}
                </div>
                <span className="text-xs font-medium text-gray-600">
                    {rating.rate.toFixed(1)} <span className="text-gray-400">({rating.count})</span>
                </span>
            </div>
        );
    };
    // --- End Utility Components ---

    return (
        <section className="py-8 md:py-16 bg-white min-h-[80vh]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <button onClick={goToHome} className="mb-6 text-sm font-medium text-gray-600 hover:text-orange-600 transition flex items-center p-2 -ml-2 rounded-lg">
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                    Back to Shopping
                </button>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
                    {/* Image Area */}
                    <div className="lg:sticky lg:top-24 rounded-2xl shadow-2xl overflow-hidden aspect-square bg-gray-50 border border-gray-100 flex items-center justify-center p-6 md:p-12">
                        <img 
                            src={product.image}
                            alt={product.title} 
                            className="max-w-full max-h-[80vh] object-contain object-center transition duration-500 hover:scale-105"
                            onError={(e) => { (e.target as HTMLImageElement).src = fallbackImageUrl }}
                        />
                    </div>

                    {/* Details Area */}
                    <div className="space-y-6">
                        <span className="text-xs font-semibold uppercase tracking-widest text-orange-600 bg-orange-50 px-3 py-1 rounded-full">{product.category}</span>
                        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-gray-900 leading-tight">{product.title}</h1>
                        
                        <div>
                             <RatingDisplay rating={product.rating} />
                        </div>
                        
                        <p className="text-3xl font-bold text-gray-900 pt-2">${product.price.toFixed(2)}</p>
                        
                        <div className="border-t border-gray-100 pt-6 space-y-4">
                            <h2 className="text-xl font-bold text-gray-800">Description</h2>
                            <p className="text-gray-600 leading-relaxed text-base">{product.description}</p>
                        </div>

                        <div className="space-y-4 pt-4">
                            {/* Simple size/option selector placeholder */}
                            <div>
                                <label htmlFor="size" className="block text-sm font-medium text-gray-700 mb-1">Select Option</label>
                                <select id="size" name="size" className="block w-full max-w-xs pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-orange-500 focus:border-orange-500 sm:text-sm rounded-lg shadow-sm">
                                    <option>Standard</option>
                                    <option>Small</option>
                                    <option>Large</option>
                                </select>
                            </div>

                            <button
                                onClick={handleAddToCart}
                                className="w-full md:w-auto flex items-center justify-center px-8 py-3 border border-transparent text-lg font-semibold rounded-xl shadow-lg text-white bg-gray-900 hover:bg-orange-600 transition duration-300 transform hover:scale-[1.005] active:scale-100 disabled:bg-gray-400"
                            >
                                Add to Cart
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

interface CartPageProps {
    cart: CartItem[];
    goToHome: () => void;
    updateCartQuantity: (id: number, delta: number) => void;
}

const CartPage: React.FC<CartPageProps> = ({ cart, goToHome, updateCartQuantity }) => {
    const SHIPPING_COST = 5.99;
    const TAX_RATE = 0.05; // 5% tax mock

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = subtotal > 50 ? 0 : SHIPPING_COST; // Free shipping over $50
    const tax = subtotal * TAX_RATE;
    const total = subtotal + shipping + tax;

    const handleRemove = (id: number) => updateCartQuantity(id, -1000); // Remove logic uses a large delta
    const handleQuantityChange = (id: number, e: React.ChangeEvent<HTMLSelectElement>) => {
        const newQuantity = parseInt(e.target.value);
        const currentItem = cart.find(item => item.id === id);
        if (currentItem) {
            updateCartQuantity(id, newQuantity - currentItem.quantity);
        }
    };
    
    const fallbackImageUrl = `https://placehold.co/100x100/f3f4f6/1f2937?text=Item`;

    return (
        <section className="py-8 md:py-16 bg-gray-50 min-h-[80vh]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-8 lg:mb-12 text-center">Your Shopping Cart</h1>
                
                {cart.length === 0 ? (
                    <div className="text-center py-16 bg-white rounded-xl shadow-lg border border-gray-100">
                        <p className="text-xl text-gray-600 mb-6">Your cart is currently empty. Start shopping!</p>
                        <button onClick={goToHome} className="text-base font-semibold text-orange-600 hover:text-orange-700 transition">
                            Continue Shopping &rarr;
                        </button>
                    </div>
                ) : (
                    <div className="lg:grid lg:grid-cols-3 lg:gap-8 xl:gap-12">
                        {/* Cart Items List */}
                        <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border border-gray-100 divide-y divide-gray-100">
                            {cart.map((item) => (
                                <div key={item.id} className="flex items-start p-4 sm:p-6">
                                    <div className="flex-shrink-0 w-24 h-24 sm:w-32 sm:h-32 bg-gray-100 rounded-lg mr-4 sm:mr-6 flex items-center justify-center p-2">
                                        <img 
                                            src={item.image}
                                            alt={item.title} 
                                            className="max-w-full max-h-full object-contain" 
                                            onError={(e) => { (e.target as HTMLImageElement).src = fallbackImageUrl }}
                                        />
                                    </div>
                                    
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-lg font-semibold text-gray-900 line-clamp-2 hover:text-orange-600 transition cursor-pointer" title={item.title}>
                                            {item.title}
                                        </h3>
                                        <p className="text-sm text-gray-500 capitalize mt-0.5">{item.category}</p>
                                        <p className="text-xl font-bold text-orange-600 mt-2">${item.price.toFixed(2)}</p>
                                    </div>
                                    
                                    <div className="flex flex-col items-end space-y-2 mt-1 ml-4">
                                        <select 
                                            value={item.quantity}
                                            onChange={(e) => handleQuantityChange(item.id, e)}
                                            className="w-16 p-1 border border-gray-300 rounded-md text-sm text-center shadow-sm focus:ring-orange-500 focus:border-orange-500"
                                            aria-label={`Quantity for ${item.title}`}
                                        >
                                            {[...Array(10)].map((_, i) => (
                                                <option key={i + 1} value={i + 1}>{i + 1}</option>
                                            ))}
                                        </select>
                                        <button 
                                            onClick={() => handleRemove(item.id)}
                                            className="text-xs font-medium text-red-500 hover:text-red-700 transition p-1"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Order Summary */}
                        <div className="lg:col-span-1 mt-8 lg:mt-0 bg-white rounded-xl shadow-lg p-6 space-y-4 h-fit sticky top-24 border border-gray-100">
                            <h2 className="text-2xl font-bold border-b pb-3 mb-3 text-gray-900">Order Summary</h2>
                            <div className="flex justify-between text-gray-700">
                                <span>Subtotal</span>
                                <span>${subtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-gray-700">
                                <span>Shipping estimate</span>
                                <span className={shipping === 0 ? "text-green-600 font-semibold" : ""}>
                                    {shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}
                                </span>
                            </div>
                            <div className="flex justify-between text-gray-700 border-b pb-4">
                                <span>Tax estimate ({TAX_RATE * 100}%)</span>
                                <span>${tax.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-xl font-bold pt-2">
                                <span>Order Total</span>
                                <span>${total.toFixed(2)}</span>
                            </div>
                            <button className="w-full bg-orange-600 text-white py-3 rounded-xl font-semibold hover:bg-orange-700 transition shadow-md mt-6 text-lg transform hover:scale-[1.005] active:scale-100">
                                Proceed to Checkout
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
};


interface HomePageProps {
    products: Product[];
    goToProduct: (product: Product) => void;
    addToCart: (product: Product) => void;
    searchTerm: string;
}

const HomePage: React.FC<HomePageProps> = ({ products, goToProduct, addToCart, searchTerm }) => {
    
    // --- Product Filtering Logic ---
    const filteredProducts = products.filter(product => 
        product.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        product.category.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const displayedProducts = filteredProducts;

    const featuredProducts = products.slice(0, 4); // Use first 4 for carousel

    const fallbackImageUrl = `https://placehold.co/600x800/f3f4f6/1f2937?text=Product`;
    const heroFallbackImageUrl = 'https://placehold.co/800x600/1e293b/ffffff?text=AURORA+Store';

    const handleAddToCart = (product: Product, e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        addToCart(product);
    };
    
    // --- Dynamic Category Generation ---
    const categoriesMap = products.reduce((acc, product) => {
        const categoryKey = product.category.toLowerCase();
        const displayName = categoryKey.charAt(0).toUpperCase() + categoryKey.slice(1);

        if (!acc[categoryKey]) {
            acc[categoryKey] = {
                name: displayName,
                count: 0,
                image: product.image,
            };
        }
        acc[categoryKey].count += 1;
        return acc;
    }, {} as { [key: string]: { name: string, count: number, image: string } });

    const uniqueCategories = Object.values(categoriesMap).slice(0, 4);
    // --- End Dynamic Category Generation ---
    
    // --- Hero Image Cycling Logic ---
    const [currentImageIndex, setCurrentImageIndex] = useState(0);

    useEffect(() => {
        if (featuredProducts.length === 0) return;

        const intervalId = setInterval(() => {
            setCurrentImageIndex(prevIndex => 
                (prevIndex + 1) % featuredProducts.length
            );
        }, 5000); // Change image every 5 seconds

        return () => clearInterval(intervalId);
    }, [featuredProducts.length]);

    const currentHeroImage = featuredProducts[currentImageIndex]?.image || heroFallbackImageUrl;

    // --- Utility Components (Icons & Helpers) ---
    const StarIcon = ({ filled = false }: { filled: boolean }) => (
        <svg
            className={`w-4 h-4 ${filled ? 'text-yellow-400' : 'text-gray-300'}`}
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
        >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.63-.921 1.93 0l2.365 7.27a1 1 0 00.95.69h7.643c.969 0 1.371 1.24.588 1.839l-6.195 4.5a1 1 0 00-.363 1.118l2.365 7.27c.3.921-.755 1.688-1.538 1.118l-6.195-4.5a1 1 0 00-1.175 0l-6.195 4.5c-.783.57-1.838-.197-1.538-1.118l2.365-7.27a1 1 0 00-.363-1.118l-6.195-4.5c-.783-.599-.381-1.839.588-1.839h7.643a1 1 0 00.95-.69l2.365-7.27z"></path>
        </svg>
    );
    const RatingDisplay: React.FC<{ rating: Rating, centered?: boolean }> = ({ rating, centered = false }) => {
        const fullStars = Math.floor(rating.rate);
        const containerClasses = centered ? 'justify-center' : '';
        
        return (
            <div className={`flex items-center space-x-1 ${containerClasses}`}>
                <div className="flex">
                    {[...Array(5)].map((_, i) => (
                        <div key={i}>
                            {i < fullStars ? (
                                <StarIcon filled={true} />
                            ) : (
                                <StarIcon filled={false} />
                            )}
                        </div>
                    ))}
                </div>
                <span className="text-xs font-medium text-gray-600">
                    {rating.rate.toFixed(1)} <span className="text-gray-400">({rating.count})</span>
                </span>
            </div>
        );
    };
    // --- End Utility Components ---

    return (
        <>
            {/* 1. Hero Section: Dynamic Image & Text */}
            <section className="bg-gray-900 py-16 md:py-24 lg:py-32">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-center justify-between">
                    {/* Text Content */}
                    <div className="lg:w-1/2 text-white mb-10 lg:mb-0">
                        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold leading-tight mb-6">
                            AURORA Store: <br />
                            Fresh Finds Daily.
                        </h1>
                        <p className="text-xl text-gray-300 mb-10 max-w-lg">
                            Explore the world of modern style and functionality, powered by the Fake Store API.
                        </p>
                        <a href="#" className="inline-flex items-center justify-center px-8 py-3 border border-transparent text-base font-semibold rounded-lg shadow-lg text-white bg-orange-600 hover:bg-orange-700 transition duration-300 transform hover:scale-[1.02] active:scale-100">
                            Shop Now
                        </a>
                    </div>

                    {/* Dynamic Hero Image */}
                    <div className="lg:w-5/12 w-full relative">
                         <div className="rounded-2xl shadow-2xl overflow-hidden aspect-[4/3] bg-white p-6 md:p-10 transition-opacity duration-1000 border border-gray-100">
                            <img 
                                key={currentHeroImage} // Key forces remount/re-animation on change
                                src={currentHeroImage}
                                alt="Featured product hero shot" 
                                className="w-full h-full object-contain rounded-xl opacity-100 transition-opacity duration-1000" 
                                loading="eager" 
                                onError={(e) => { (e.target as HTMLImageElement).src = heroFallbackImageUrl }}
                            />
                        </div>
                        {/* Simple dots for image indicator */}
                        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
                            {featuredProducts.map((_, index) => (
                                <div 
                                    key={index}
                                    className={`w-2 h-2 rounded-full transition-all duration-300 cursor-pointer ${
                                        index === currentImageIndex ? 'bg-orange-600 w-4' : 'bg-white opacity-50'
                                    }`}
                                    onClick={() => setCurrentImageIndex(index)}
                                ></div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. Featured Categories (Dynamic) */}
            <section className="py-12 md:py-20 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h2 className="text-3xl font-bold mb-10 text-center text-gray-900">Shop By Category</h2>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-8">
                        {uniqueCategories.map((category) => (
                            <a key={category.name} href="#" className="group block rounded-xl overflow-hidden shadow-lg border border-gray-100 hover:shadow-xl transition duration-300 transform hover:-translate-y-1">
                                <div className="w-full h-36 sm:h-48 object-cover bg-gray-50 transition duration-500 group-hover:opacity-90 p-4 flex items-center justify-center">
                                    <img 
                                        src={category.image} 
                                        alt={`${category.name} Category`} 
                                        className="max-w-full max-h-full object-contain transition duration-500 group-hover:scale-105" 
                                        loading="lazy" 
                                        onError={(e) => { (e.target as HTMLImageElement).src = `https://placehold.co/600x400/94a3b8/fff?text=${category.name.replace(/\s/g, '+')}` }}
                                    />
                                </div>
                                <div className="p-4 sm:p-5 bg-white text-center">
                                    <h3 className="text-base font-semibold text-gray-800 group-hover:text-orange-600 transition duration-300">{category.name}</h3>
                                    <p className="text-sm text-gray-500 mt-0.5">{category.count} items</p>
                                </div>
                            </a>
                        ))}
                    </div>
                </div>
            </section>
            
            {/* 3. Featured Products Grid (Card Redesign & Filtering) */}
            <section className="py-12 md:py-20 bg-gray-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-center mb-4 text-gray-900">
                        {searchTerm ? `Search Results for "${searchTerm}"` : 'Shop Our Collection'}
                    </h2>
                    <p className="text-center text-gray-600 mb-10 md:mb-16">
                        {displayedProducts.length > 0 
                            ? `Showing ${displayedProducts.length} product(s).` 
                            : `No results found for "${searchTerm}". Try a different term.`}
                    </p>
                    
                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8 lg:gap-x-6 lg:gap-y-10">
                        {displayedProducts.map((product) => (
                            <div 
                                key={product.id} 
                                className="group bg-white rounded-xl shadow-md border border-gray-100 transition duration-300 hover:shadow-xl hover:-translate-y-0.5 cursor-pointer flex flex-col overflow-hidden"
                                onClick={() => goToProduct(product)}
                            >
                                {/* Image Area */}
                                <div className="aspect-[3/4] w-full overflow-hidden flex items-center justify-center bg-gray-50 p-4">
                                    <img 
                                        src={product.image}
                                        alt={product.title} 
                                        className="h-full w-full object-contain object-center transition duration-500 group-hover:scale-105" 
                                        loading="lazy" 
                                        onError={(e) => { (e.target as HTMLImageElement).src = fallbackImageUrl }}
                                    />
                                </div>
                                
                                {/* Text Content */}
                                <div className="p-4 sm:p-5 flex-grow flex flex-col justify-between space-y-2">
                                    <div>
                                        <p className="text-xs uppercase text-gray-400 font-medium line-clamp-1">{product.category}</p>
                                        <h3 className="mt-1 text-sm sm:text-base font-semibold text-gray-800 line-clamp-2 leading-snug group-hover:text-orange-600 transition">{product.title}</h3>
                                        <div className="mt-2">
                                            <RatingDisplay rating={product.rating} />
                                        </div>
                                    </div>
                                    
                                    <div className="pt-2">
                                        <p className="text-xl font-bold text-gray-900 mb-2">${product.price.toFixed(2)}</p>
                                        <button 
                                            onClick={(e) => handleAddToCart(product, e)}
                                            className="w-full bg-gray-900 text-white py-2 text-sm rounded-lg font-medium hover:bg-orange-600 transition duration-300 shadow-md"
                                        >
                                            Add to Cart
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    
                    <div className="mt-12 text-center">
                        <a href="#" className="inline-flex items-center justify-center px-6 py-2 border border-gray-300 text-base font-medium rounded-full text-gray-700 bg-white hover:bg-gray-100 transition duration-300 shadow-lg">
                            Browse All Products
                        </a>
                    </div>
                </div>
            </section>

            {/* 4. Value Proposition/Banner */}
            <section className="py-16 md:py-24 bg-orange-600">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <h2 className="text-4xl sm:text-5xl font-extrabold text-white mb-4">
                        Quick Delivery. Secure Payments.
                    </h2>
                    <p className="text-xl text-orange-200 mb-8">
                        Experience hassle-free shopping from start to finish.
                    </p>
                    <a href="#" className="inline-flex items-center justify-center px-8 py-3 border border-white text-base font-semibold rounded-lg shadow-lg text-orange-600 bg-white hover:bg-orange-50 transition duration-300 transform hover:scale-[1.02] active:scale-100">
                        Check Our Policies
                    </a>
                </div>
            </section>
        </>
    );
};

// --- Main App Component ---
const App: React.FC = () => {
    const [page, setPage] = useState<Page>('home');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [products, setProducts] = useState<Product[]>([]);
    const [searchTerm, setSearchTerm] = useState(''); // State for search term
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [notification, setNotification] = useState<string | null>(null);
    const [cart, setCart] = useState<CartItem[]>([]);


    // Navigation handlers are wrapped in useCallback for performance
    const goToHome = useCallback(() => {
        setPage('home');
        setSelectedProduct(null);
        setIsMobileMenuOpen(false);
        setSearchTerm(''); // Clear search when navigating to home
    }, []);

    const goToCart = useCallback(() => {
        setPage('cart');
        setIsMobileMenuOpen(false); // Close menu if navigation occurred
    }, []);

    const goToProduct = useCallback((product: Product) => {
        setSelectedProduct(product);
        setPage('product');
    }, []);

    const handleSearchChange = useCallback((term: string) => {
        setSearchTerm(term);
        setPage('home'); // Ensure we are on the home page when searching
    }, []);

    const toggleMobileMenu = useCallback(() => {
        setIsMobileMenuOpen(prev => !prev);
    }, []);

    const showNotification = useCallback((message: string) => {
        setNotification(message);
        setTimeout(() => setNotification(null), 3000);
    }, []);

    // Cart Management Logic
    const addToCart = useCallback((product: Product) => {
        setCart(prevCart => {
            const existingItem = prevCart.find(item => item.id === product.id);

            if (existingItem) {
                return prevCart.map(item =>
                    item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            } else {
                return [...prevCart, { ...product, quantity: 1 }];
            }
        });
        showNotification(`${product.title} added to cart!`);
    }, [showNotification]);

    const updateCartQuantity = useCallback((id: number, delta: number) => {
        setCart(prevCart => {
            const updatedCart = prevCart.map(item => {
                if (item.id === id) {
                    const newQuantity = item.quantity + delta;
                    return { ...item, quantity: newQuantity };
                }
                return item;
            }).filter(item => item.quantity > 0);

            if (delta < 0 && updatedCart.length < prevCart.length) {
                const removedItem = prevCart.find(item => item.id === id);
                if (removedItem) {
                     showNotification(`${removedItem.title} removed from cart.`);
                }
            }
            return updatedCart;
        });
    }, [showNotification]);
    
    // API Fetch using the mockAxios interface with real data
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const response = await mockAxios.get(FAKESTORE_API_URL);
                setProducts(response.data);
                setIsLoading(false);
            } catch (error) {
                console.error("Failed to fetch products in App:", error);
                showNotification("Error loading products. Check your network or the API status.");
                setIsLoading(false);
            }
        };

        fetchProducts();
    }, [showNotification]); 

    // Total items for cart badge
    const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

    // Conditional Page Rendering
    const renderPage = () => {
        if (isLoading) {
            return (
                <div className="flex flex-col justify-center items-center h-96">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-900 border-t-transparent"></div>
                    <p className="ml-4 mt-4 text-xl font-medium text-gray-700">Connecting to Fakestore API...</p>
                </div>
            );
        }

        switch (page) {
            case 'product':
                return selectedProduct ? (
                    <ProductDetail 
                        product={selectedProduct} 
                        goToHome={goToHome} 
                        addToCart={addToCart} 
                        showNotification={showNotification}
                    />
                ) : <HomePage products={products} goToProduct={goToProduct} addToCart={addToCart} searchTerm={searchTerm} />;
            case 'cart':
                return <CartPage cart={cart} goToHome={goToHome} updateCartQuantity={updateCartQuantity} />;
            case 'home':
            default:
                return <HomePage products={products} goToProduct={goToProduct} addToCart={addToCart} searchTerm={searchTerm} />;
        }
    };


    return (
        <div className="text-gray-900 antialiased min-h-screen bg-white font-sans">
            
            {/* Floating Notification Box (Custom Alert) */}
            <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] transition-opacity duration-300 ${notification ? 'opacity-100 visible' : 'opacity-0 invisible'}`}>
                {notification && (
                    <div className="bg-gray-900 text-white px-6 py-3 rounded-full shadow-xl text-sm font-medium border border-orange-500">
                        {notification}
                    </div>
                )}
            </div>

            {/* Navbar (Header is fixed and responsive) */}
            <header className="sticky top-0 z-50 bg-white border-b border-gray-100 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16 md:h-20">
                        
                        {/* 1. Logo/Brand Name (Left Aligned) */}
                        <div className="flex-shrink-0">
                            <a href="#" onClick={goToHome} className="text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900 hover:text-orange-600 transition">AURORA</a>
                        </div>
                        
                        {/* 2. Search Bar (Centered on desktop, fills available space) */}
                        <div className="hidden md:flex flex-1 justify-center px-4">
                            <SearchBar 
                                products={products} 
                                searchTerm={searchTerm} 
                                setSearchTerm={handleSearchChange}
                                goToProduct={goToProduct}
                                isMobile={false}
                            />
                        </div>

                        {/* 3. Icons & Mobile Menu Button (Right Aligned) */}
                        <div className="flex items-center space-x-2 sm:space-x-4 flex-shrink-0">
                            {/* Cart Icon */}
                            <button 
                                onClick={goToCart}
                                className="relative p-2 rounded-full hover:bg-gray-100 transition duration-150" 
                                aria-label="Shopping Cart"
                            >
                                <CartIcon />
                                {cartCount > 0 && (
                                    <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-orange-600 rounded-full min-w-[20px] h-[20px] ring-2 ring-white">
                                        {cartCount}
                                    </span>
                                )}
                            </button>
                            {/* Mobile Menu Button */}
                            <button 
                                onClick={toggleMobileMenu} 
                                className="md:hidden p-2 rounded-full hover:bg-gray-100 transition duration-150" 
                                aria-label="Toggle Menu"
                            >
                                <MenuIcon isOpen={isMobileMenuOpen} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Mobile Search & Menu (Hidden on desktop) */}
                <div className={`${isMobileMenuOpen ? 'block' : 'hidden'} md:hidden bg-white shadow-lg border-t border-gray-100 transition-all duration-300`}>
                    <div className="p-4">
                        <SearchBar 
                            products={products} 
                            searchTerm={searchTerm} 
                            setSearchTerm={handleSearchChange}
                            goToProduct={goToProduct}
                            isMobile={true}
                        />
                        <div className="space-y-1 mt-3">
                            {/* Mobile navigation links */}
                            <a href="#" onClick={goToHome} className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-orange-600">Shop All</a>
                            <a href="#" onClick={goToCart} className="w-full text-left block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-orange-600">
                                View Cart ({cartCount})
                            </a>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content: Renders the current page */}
            <main className="min-h-[80vh]">
                {renderPage()}
            </main>

            {/* Footer - Always visible */}
            <footer className="bg-gray-900 text-white py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center text-gray-500 text-sm">
                        <p className="mb-2">Data sourced from <a href="https://fakestoreapi.com" target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:text-orange-500">Fakestore API</a> for demonstration purposes.</p>
                        <p>© 2025 AURORA. All rights reserved.</p>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default App;