// UI Components
export { default as Button } from './Button';
export { default as Input } from './Input';
export { default as Avatar } from './Avatar';
export { default as Badge } from './Badge';
export { default as Spinner } from './Spinner';
export { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from './Dialog';
export {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem
} from './Select';

export function Card({ children, className, ...props }) {
  return (
    <div
      className={`bg-white rounded-lg shadow-sm ${className || ''}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function SpinnerInline({ size = 'medium', className = '' }) {
  const sizeClasses = {
    small: 'h-4 w-4',
    medium: 'h-6 w-6',
    large: 'h-8 w-8',
  };

  return (
    <div className={`inline-block animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent ${sizeClasses[size]} ${className}`} />
  );
} 