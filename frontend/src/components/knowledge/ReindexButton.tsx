import { useState } from 'react';
import { Button } from '../common/Button';
import { RefreshCw } from 'lucide-react';

interface ReindexButtonProps {
  onReindex: () => Promise<void>;
}

export const ReindexButton = ({ onReindex }: ReindexButtonProps) => {
  const [isReindexing, setIsReindexing] = useState(false);

  const handleReindex = async () => {
    setIsReindexing(true);
    try {
      await onReindex();
    } finally {
      setIsReindexing(false);
    }
  };

  return (
    <Button
      variant="secondary"
      onClick={handleReindex}
      isLoading={isReindexing}
      disabled={isReindexing}
    >
      {!isReindexing && <RefreshCw className="w-4 h-4 mr-2" />}
      Переиндексировать всё
    </Button>
  );
};
