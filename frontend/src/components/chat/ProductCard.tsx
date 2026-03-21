import React from 'react';
import { ChatProduct } from '../../types/chat';
import { Button } from '../common/Button';
import { ShoppingCart, Info, LayoutPanelLeft } from 'lucide-react';

export const ProductCard = ({ product }: { product: ChatProduct; key?: React.Key }) => {
  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl overflow-hidden flex flex-col hover:border-orange-500/50 transition-colors group">
      <div className="aspect-video bg-stone-800 relative flex items-center justify-center">
        <div className="text-stone-600 group-hover:text-orange-500/20 transition-colors">
          <LayoutPanelLeft size={48} />
        </div>
        <div className="absolute top-2 left-2">
          <span className="bg-orange-600/20 text-orange-500 text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider border border-orange-500/30">
            {product.category}
          </span>
        </div>
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <h4 className="font-semibold text-stone-100 mb-1 leading-tight">{product.title}</h4>
        <p className="text-xs text-stone-400 mb-4 flex-1">{product.mainProperties}</p>
        
        <div className="flex items-end justify-between mt-auto">
          <div className="flex flex-col">
            <span className="text-xs text-stone-500">Цена от</span>
            <span className="text-lg font-semibold text-orange-500">
              {product.price} <span className="text-sm font-normal text-stone-400">₽/{product.unit}</span>
            </span>
          </div>
          <div className="flex gap-2">
            <Button size="icon" variant="outline" className="h-8 w-8">
              <Info className="w-4 h-4" />
            </Button>
            <Button size="sm" className="h-8">
              <ShoppingCart className="w-3.5 h-3.5 mr-1.5" />
              В заказ
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
