import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Product } from '../data/products';

interface CartItem extends Product {
  quantity: number;
}

const CART_STORAGE_KEY = 'yoseph-design-cart-v1';

function isStoredCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  const validImages =
    item.images === undefined ||
    (Array.isArray(item.images) &&
      item.images.every((image) => typeof image === 'string'));
  const validModelFiles =
    item.modelFiles === undefined ||
    (Array.isArray(item.modelFiles) &&
      item.modelFiles.every(
        (file) =>
          typeof file === 'object' &&
          file !== null &&
          'format' in file &&
          typeof file.format === 'string',
      ));

  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.description === 'string' &&
    typeof item.price === 'number' &&
    Number.isFinite(item.price) &&
    typeof item.category === 'string' &&
    typeof item.image === 'string' &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0 &&
    (item.featured === undefined || typeof item.featured === 'boolean') &&
    (item.has3D === undefined || typeof item.has3D === 'boolean') &&
    validImages &&
    validModelFiles
  );
}

function readStoredCart(): CartItem[] {
  if (typeof window === 'undefined') return [];

  try {
    const stored = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      console.warn('Stored cart has an invalid format; starting with an empty cart.');
      return [];
    }

    const items = parsed.filter(isStoredCartItem);
    if (items.length !== parsed.length) {
      console.warn('Stored cart contained invalid items; those items were discarded.');
    }
    return items;
  } catch (error) {
    console.warn('Could not restore the cart from localStorage:', error);
    return [];
  }
}

interface CartContextType {
  items: CartItem[];
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  total: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(readStoredCart);

  useEffect(() => {
    try {
      if (items.length === 0) {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      } else {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      }
    } catch (error) {
      console.error('Could not persist the cart to localStorage:', error);
    }
  }, [items]);

  const addItem = (product: Product) => {
    setItems(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeItem = (productId: string) => {
    setItems(prev => prev.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }
    setItems(prev => prev.map(item => 
      item.id === productId ? { ...item, quantity } : item
    ));
  };

  const clearCart = () => setItems([]);

  const total = useMemo(() => 
    items.reduce((acc, item) => acc + item.price * item.quantity, 0),
  [items]);

  const itemCount = useMemo(() => 
    items.reduce((acc, item) => acc + item.quantity, 0),
  [items]);

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, total, itemCount }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};