'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2, Eye, EyeOff } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import type { TranslationKey } from '@/i18n';
import type { Product, ProductStatus } from '@/types/supabase';
import { revalidateProducts } from '../../actions';

export const dynamic = 'force-dynamic';

const statusKeys: Record<ProductStatus, TranslationKey> = {
  concept: 'admin.status.concept',
  prototype: 'admin.status.prototype',
  pilot: 'admin.status.pilot',
  coming_soon: 'admin.status.coming_soon',
  published: 'admin.status.published',
};

const emptyForm = {
  title: '',
  slug: '',
  short_description: '',
  description: '',
  details: '',
  note: '',
  image_url: '',
  status: 'coming_soon' as ProductStatus,
  cta_text: '',
  cta_link: '',
  display_order: 0,
  is_published: true,
};

export default function ProductsPage() {
  const { t, tp } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({ ...emptyForm });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('products').select('*').order('display_order');
    setProducts(
      (data || []).map((row) => ({
        ...row,
        details: Array.isArray(row.details)
          ? row.details.filter((item): item is string => typeof item === 'string')
          : null,
      })),
    );
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const handleSubmit = async () => {
    setSaving(true);
    setError('');

    if (!formData.slug.trim()) {
      setError(t('admin.products.slugError'));
      setSaving(false);
      return;
    }

    const dataToSave = {
      title: formData.title,
      slug: formData.slug.trim(),
      short_description: formData.short_description || null,
      description: formData.description || null,
      details: formData.details
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      note: formData.note || null,
      image_url: formData.image_url || null,
      status: formData.status,
      cta_text: formData.cta_text || null,
      cta_link: formData.cta_link || null,
      display_order: formData.display_order,
      is_published: formData.is_published,
    };

    const result = editingProduct
      ? await supabase.from('products').update(dataToSave).eq('id', editingProduct.id)
      : await supabase.from('products').insert([dataToSave]);

    setSaving(false);

    if (result.error) {
      setError(tp('admin.products.saveError', { message: result.error.message }));
      return;
    }

    setIsOpen(false);
    setEditingProduct(null);
    setFormData({ ...emptyForm });
    await revalidateProducts();
    void fetchProducts();
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      title: product.title,
      slug: product.slug,
      short_description: product.short_description || '',
      description: product.description || '',
      details: Array.isArray(product.details) ? product.details.join('\n') : '',
      note: product.note || '',
      image_url: product.image_url || '',
      status: product.status ?? 'coming_soon',
      cta_text: product.cta_text || '',
      cta_link: product.cta_link || '',
      display_order: product.display_order ?? 0,
      is_published: product.is_published ?? true,
    });
    setIsOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('admin.products.confirmDelete'))) return;
    const { error: deleteError } = await supabase.from('products').delete().eq('id', id);
    if (deleteError) {
      setError(tp('admin.products.deleteError', { message: deleteError.message }));
      return;
    }
    await revalidateProducts();
    void fetchProducts();
  };

  const handleTogglePublish = async (product: Product) => {
    const { error: updateError } = await supabase
      .from('products')
      .update({ is_published: !(product.is_published ?? false) })
      .eq('id', product.id);
    if (updateError) {
      setError(tp('admin.products.publishError', { message: updateError.message }));
      return;
    }
    await revalidateProducts();
    void fetchProducts();
  };

  const openNewDialog = () => {
    setEditingProduct(null);
    setFormData({ ...emptyForm });
    setIsOpen(true);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('admin.products')}</h1>
        <Button type="button" onClick={openNewDialog}>
          <Plus className="w-4 h-4 me-2" aria-hidden="true" />
          {t('admin.products.add')}
        </Button>
      </div>

      <div aria-live="polite" aria-atomic="true">
        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700 bg-red-50 p-3 rounded-lg">
            {error}
          </p>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center" role="status">
              {t('admin.loading')}
            </div>
          ) : products.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">{t('admin.noData')}</div>
          ) : (
            <Table>
              <TableCaption className="sr-only">{t('admin.products')}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.table.order')}</TableHead>
                  <TableHead>{t('admin.table.title')}</TableHead>
                  <TableHead>{t('admin.table.status')}</TableHead>
                  <TableHead>{t('admin.table.published')}</TableHead>
                  <TableHead>{t('admin.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>{product.display_order}</TableCell>
                    <TableCell className="font-medium">{product.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {product.status ? t(statusKeys[product.status]) : '-'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(product)}
                        aria-label={
                          product.is_published
                            ? t('admin.products.unpublish')
                            : t('admin.products.publish')
                        }
                      >
                        {product.is_published ? (
                          <Eye className="w-5 h-5 text-green-600" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t('admin.products.edit')}
                          onClick={() => handleEdit(product)}
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t('admin.products.deleteProduct')}
                          onClick={() => handleDelete(product.id)}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? t('admin.products.edit') : t('admin.products.addNew')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="product-title" className="text-sm font-medium">
                  {t('admin.table.title')}
                </label>
                <Input
                  id="product-title"
                  value={formData.title}
                  onChange={(event) => {
                    const value = event.target.value;
                    const latinSlug = value
                      .toLowerCase()
                      .trim()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '');
                    setFormData({
                      ...formData,
                      title: value,
                      slug: editingProduct ? formData.slug : latinSlug,
                    });
                  }}
                  placeholder={t('admin.placeholder.productName')}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="product-slug" className="text-sm font-medium">
                  {t('admin.field.slug')}
                </label>
                <Input
                  id="product-slug"
                  value={formData.slug}
                  required
                  dir="ltr" lang="en"
                  onChange={(event) => setFormData({ ...formData, slug: event.target.value })}
                  placeholder={t('admin.placeholder.slug')}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="product-short-description" className="text-sm font-medium">
                {t('admin.field.shortDescription')}
              </label>
              <Textarea
                id="product-short-description"
                value={formData.short_description}
                onChange={(event) =>
                  setFormData({ ...formData, short_description: event.target.value })
                }
                placeholder={t('admin.placeholder.shortDescription')}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="product-description" className="text-sm font-medium">
                {t('admin.field.description')}
              </label>
              <Textarea
                id="product-description"
                value={formData.description}
                onChange={(event) => setFormData({ ...formData, description: event.target.value })}
                placeholder={t('admin.placeholder.description')}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="product-details" className="text-sm font-medium">
                {t('admin.field.details')}
              </label>
              <Textarea
                id="product-details"
                value={formData.details}
                onChange={(event) => setFormData({ ...formData, details: event.target.value })}
                placeholder={t('admin.placeholder.details')}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="product-note" className="text-sm font-medium">
                {t('admin.field.note')}
              </label>
              <Textarea
                id="product-note"
                value={formData.note}
                onChange={(event) => setFormData({ ...formData, note: event.target.value })}
                placeholder={t('admin.placeholder.note')}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="product-image-url" className="text-sm font-medium">
                {t('admin.field.imageUrl')}
              </label>
              <Input
                id="product-image-url"
                value={formData.image_url}
                dir="ltr" lang="en"
                onChange={(event) => setFormData({ ...formData, image_url: event.target.value })}
                placeholder={t('admin.placeholder.imageUrl')}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="product-status" className="text-sm font-medium">
                  {t('admin.field.status')}
                </label>
                <Select
                  value={formData.status}
                  onValueChange={(value) =>
                    setFormData({ ...formData, status: value as ProductStatus })
                  }
                >
                  <SelectTrigger id="product-status" aria-label={t('admin.field.status')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(statusKeys) as ProductStatus[]).map((status) => (
                      <SelectItem key={status} value={status}>
                        {t(statusKeys[status])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="product-order" className="text-sm font-medium">
                  {t('admin.field.order')}
                </label>
                <Input
                  id="product-order"
                  type="number"
                  value={formData.display_order}
                  onChange={(event) =>
                    setFormData({ ...formData, display_order: parseInt(event.target.value) || 0 })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="product-cta-text" className="text-sm font-medium">
                  {t('admin.field.ctaText')}
                </label>
                <Input
                  id="product-cta-text"
                  value={formData.cta_text}
                  onChange={(event) => setFormData({ ...formData, cta_text: event.target.value })}
                  placeholder={t('admin.placeholder.ctaText')}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="product-cta-link" className="text-sm font-medium">
                  {t('admin.field.ctaLink')}
                </label>
                <Input
                  id="product-cta-link"
                  dir="ltr" lang="en"
                  value={formData.cta_link}
                  onChange={(event) => setFormData({ ...formData, cta_link: event.target.value })}
                  placeholder={t('admin.placeholder.ctaLink')}
                />
              </div>
            </div>
            <div className="flex justify-end gap-4 pt-4">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="button" onClick={handleSubmit} disabled={saving}>
                {saving ? t('admin.products.saving') : t('admin.products.save')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
