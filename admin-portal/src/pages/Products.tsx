import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Package,
  FileCode,
  Edit2,
  Check,
  X,
  ExternalLink,
  Key,
  Download,
  HardDrive,
  Film,
  Plus,
  Trash2,
  FolderOpen,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Tag,
  Layers,
  Search,
  Star,
  Flame,
  ShieldCheck,
  HelpCircle,
  Video,
  Copy,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { Product, CategoryItem } from '../api/types';
import { formatCurrency } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import DataTable, { Column } from '../components/common/DataTable';
import ProductMediaFields from '../components/common/ProductMediaFields';
import StorageUsageCard from '../components/common/StorageUsageCard';
import {
  deleteAdminSkillFile,
  downloadAdminSkillFile,
  extractSkillFileIdFromUrl,
  uploadSkillFileToServer,
} from '../lib/hostingerMedia';

function dedupeCatalogProducts(list: Product[]): Product[] {
  const byKey = new Map<string, Product>();
  for (const p of list || []) {
    if (!p || p.is_deleted || p.status === 'trash') continue;
    const key = String(p.slug || p.id || '').trim().toLowerCase();
    if (!key) continue;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, p);
      continue;
    }
    const mergedFilesMap = new Map<string, NonNullable<Product['files']>[number]>();
    for (const f of [...(prev.files || []), ...(p.files || [])]) {
      if (f && f.file_url) mergedFilesMap.set(f.file_url, f);
    }
    byKey.set(key, {
      ...prev,
      ...p,
      price: Number(p.price || prev.price || 0),
      regular_price: Number(p.regular_price || prev.regular_price || 0),
      featured_image: p.featured_image || prev.featured_image,
      google_drive_link: p.google_drive_link || prev.google_drive_link,
      files: Array.from(mergedFilesMap.values()),
    });
  }
  return Array.from(byKey.values());
}

function isGta6AdminProduct(prod: Partial<Product>): boolean {
  const joined = `${prod.id || ''} ${prod.slug || ''} ${prod.name || ''}`.toLowerCase();
  return joined.includes('gta-6') || joined.includes('gta6') || joined.includes('gta 6');
}

export default function Products() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<'all' | 'digital' | 'categories'>('all');
  const [generatedTokens, setGeneratedTokens] = useState<Record<string, string>>({});
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [skillUploading, setSkillUploading] = useState(false);
  const [skillUploadProgress, setSkillUploadProgress] = useState(0);
  const [skillTestingId, setSkillTestingId] = useState<string | null>(null);

  const handleUploadSkillFileForEdit = async (
    e: React.ChangeEvent<HTMLInputElement>,
    replaceIndex?: number
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingProduct) return;

    setSkillUploading(true);
    setSkillUploadProgress(0);
    try {
      const uploaded = await uploadSkillFileToServer(file, {
        productId: String(editingProduct.id),
        productSlug: editForm.slug || editingProduct.slug,
        onProgress: (pct) => setSkillUploadProgress(pct),
      });

      setEditForm((prev) => {
        const nextFiles = [...prev.drive_files];
        const newEntry = {
          id: uploaded.fileId,
          name: uploaded.fileName,
          file_url: uploaded.internalUrl,
        };

        const isGuideName = (n?: string) =>
          /\.(?:pdf|html|htm)$/i.test(String(n || '').trim()) ||
          /\b(?:guide|tutorial|manual|start\s*here)\b/i.test(String(n || '').trim());
        const uploadedIsGuide = isGuideName(uploaded.fileName);

        if (typeof replaceIndex === 'number' && replaceIndex >= 0 && replaceIndex < nextFiles.length) {
          const oldId = extractSkillFileIdFromUrl(nextFiles[replaceIndex]?.file_url);
          if (oldId && oldId !== uploaded.fileId) {
            deleteAdminSkillFile(oldId).catch(() => {});
          }
          nextFiles[replaceIndex] = newEntry;
        } else {
          const matchingSlotIdx = nextFiles.findIndex(
            (f) =>
              Boolean(extractSkillFileIdFromUrl(f.file_url)) &&
              isGuideName(f.name) === uploadedIsGuide
          );
          const emptyIdx = nextFiles.findIndex((f) => !String(f.file_url || '').trim());
          if (matchingSlotIdx >= 0) {
            const oldId = extractSkillFileIdFromUrl(nextFiles[matchingSlotIdx]?.file_url);
            if (oldId && oldId !== uploaded.fileId) {
              deleteAdminSkillFile(oldId).catch(() => {});
            }
            nextFiles[matchingSlotIdx] = newEntry;
          } else if (emptyIdx >= 0) {
            nextFiles[emptyIdx] = newEntry;
          } else if (uploadedIsGuide) {
            nextFiles.push(newEntry);
          } else {
            // Always place uploaded skill archive at index 0 ahead of any setup guide link
            nextFiles.unshift(newEntry);
          }
        }

        // Keep direct skill archive(s) first, then direct PDF/HTML guide(s), then external links
        const orderedFiles = [
          ...nextFiles.filter(
            (f) => Boolean(extractSkillFileIdFromUrl(f.file_url)) && !isGuideName(f.name)
          ),
          ...nextFiles.filter(
            (f) => Boolean(extractSkillFileIdFromUrl(f.file_url)) && isGuideName(f.name)
          ),
          ...nextFiles.filter((f) => !extractSkillFileIdFromUrl(f.file_url)),
        ];

        return {
          ...prev,
          drive_files: orderedFiles,
          google_drive_link: orderedFiles[0]?.file_url || uploaded.internalUrl,
          file_name: orderedFiles[0]?.name || uploaded.fileName,
        };
      });

      const sizeLabel =
        uploaded.sizeBytes >= 1024 * 1024
          ? `${(uploaded.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(uploaded.sizeBytes / 1024))} KB`;
      success(
        'Skill File Uploaded!',
        `"${uploaded.fileName}" (${sizeLabel}) uploaded securely. Click "Save All Product Changes" to publish.`
      );
    } catch (err: any) {
      error('Skill Upload Failed', err?.message || 'Could not upload skill file.');
    } finally {
      setSkillUploading(false);
      setSkillUploadProgress(0);
    }
  };

  const handleTestAdminSkillDownload = async (fileId: string, fileName?: string) => {
    setSkillTestingId(fileId);
    try {
      await downloadAdminSkillFile(fileId, fileName);
      success('Download Started', `Testing download for "${fileName || fileId}".`);
    } catch (err: any) {
      error('Test Download Failed', err?.message || 'Could not download file.');
    } finally {
      setSkillTestingId(null);
    }
  };

  // Filter states
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [driveTabSearch, setDriveTabSearch] = useState<string>('');

  // ==========================================
  // 1. DATA QUERIES
  // ==========================================
  const { data: products = [], isLoading: isProductsLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => portalApi.getProducts(),
  });

  const { data: categories = [], isLoading: isCategoriesLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => portalApi.getCategories(),
  });

  // ==========================================
  // 2. CREATE PRODUCT MODAL STATE
  // ==========================================
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [addTab, setAddTab] = useState<'basic' | 'media' | 'details' | 'files'>('basic');
  const [createForm, setCreateForm] = useState({
    name: '',
    slug: '',
    price: 99,
    regular_price: 999,
    reseller_price: 199,
    reseller_regular_price: 1999,
    status: 'publish' as Product['status'],
    stock_status: 'instock' as Product['stock_status'],
    category: 'Trending Reels',
    reel_count: 1000,
    format: 'MP4',
    resolution: '1080P Full HD (9:16)',
    featured_image: '',
    preview_video_url: '',
    preview_video_enabled: false,
    gallery_images_text: '',
    short_description: '',
    description: '',
    features_text: '',
    google_drive_link: '',
    file_name: '',
    drive_files: [
      {
        id: 'file-1',
        name: '',
        file_url: '',
      },
    ] as Array<{ id: string; name: string; file_url: string }>,
    is_hot: false,
    is_trending: false,
    rating: 5,
    review_count: 443,
    product_type: 'reels_bundle' as NonNullable<Product['product_type']>,
    unit_label: '',
    format_label: '',
    spec_badge: '',
    delivery_label: '',
    pricing_plans: [] as NonNullable<Product['pricing_plans']>,
  });

  // ==========================================
  // 3. FULL PRODUCT EDIT MODAL STATE
  // ==========================================
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editTab, setEditTab] = useState<'basic' | 'media' | 'details' | 'files'>('basic');
  const [editForm, setEditForm] = useState<{
    name: string;
    slug: string;
    price: number;
    regular_price: number;
    reseller_price: number;
    reseller_regular_price: number;
    status: Product['status'];
    stock_status: Product['stock_status'];
    category: string;
    reel_count: number;
    format: string;
    resolution: string;
    featured_image: string;
    preview_video_url: string;
    preview_video_enabled: boolean;
    gallery_images_text: string;
    short_description: string;
    description: string;
    features_text: string;
    google_drive_link: string;
    file_name: string;
    drive_files: Array<{ id: string; name: string; file_url: string }>;
    is_hot: boolean;
    is_trending: boolean;
    rating: number;
    review_count: number;
    product_type: NonNullable<Product['product_type']>;
    unit_label: string;
    format_label: string;
    spec_badge: string;
    delivery_label: string;
    pricing_plans: NonNullable<Product['pricing_plans']>;
  }>({
    name: '',
    slug: '',
    price: 99,
    regular_price: 999,
    reseller_price: 199,
    reseller_regular_price: 1999,
    status: 'publish',
    stock_status: 'instock',
    category: 'Trending Reels',
    reel_count: 1000,
    format: 'MP4',
    resolution: '1080P Full HD',
    featured_image: '',
    preview_video_url: '',
    preview_video_enabled: false,
    gallery_images_text: '',
    short_description: '',
    description: '',
    features_text: '',
    google_drive_link: '',
    file_name: '',
    drive_files: [{ id: 'file-1', name: '', file_url: '' }],
    is_hot: false,
    is_trending: false,
    rating: 4.9,
    review_count: 350,
    product_type: 'reels_bundle',
    unit_label: '',
    format_label: '',
    spec_badge: '',
    delivery_label: '',
    pricing_plans: [],
  });

  // ==========================================
  // 4. CATEGORY MODALS STATE
  // ==========================================
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    slug: '',
    description: '',
    count: 0,
    icon: '✨',
  });

  // ==========================================
  // 5. MUTATIONS
  // ==========================================
  const createMutation = useMutation({
    mutationFn: (newProd: Partial<Product>) => portalApi.createProduct(newProd),
    onSuccess: (created) => {
      queryClient.setQueryData(['products'], (old: Product[] = []) => [created, ...old]);
      success('Product Published', `"${created.name}" is now live in store.`);
      setIsCreateModalOpen(false);
      setAddTab('basic');
      setCreateForm({
        name: '',
        slug: '',
        price: 99,
        regular_price: 999,
        reseller_price: 199,
        reseller_regular_price: 1999,
        status: 'publish',
        stock_status: 'instock',
        category: categories[0]?.name || 'Trending Reels',
        reel_count: 1000,
        format: 'MP4',
        resolution: '1080P Full HD (9:16)',
        featured_image: '',
        preview_video_url: '',
        preview_video_enabled: false,
        gallery_images_text: '',
        short_description: '',
        description: '',
        features_text: '',
        google_drive_link: '',
        file_name: '',
        drive_files: [{ id: 'file-1', name: '', file_url: '' }],
        is_hot: false,
        is_trending: false,
        rating: 5,
        review_count: 443,
        product_type: 'reels_bundle',
        unit_label: '',
        format_label: '',
        spec_badge: '',
        delivery_label: '',
        pricing_plans: [],
      });
    },
    onError: (err: any) => error('Creation Failed', err.message || 'Could not save product.'),
  });

  const updateMutation = useMutation({
    mutationFn: (updated: Partial<Product> & { id: string | number }) =>
      portalApi.updateProduct(updated),
    onSuccess: (updated) => {
      queryClient.setQueryData(['products'], (old: Product[] = []) =>
        old.map((p) => (String(p.id) === String(updated.id) ? { ...p, ...updated } : p))
      );
      success('Product Updated', `All details saved successfully for "${updated.name || updated.id}"`);
      setEditingProduct(null);
    },
    onError: (err: any) => {
      error('Update Failed', err.message || 'Could not update product details.');
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: ({ id, slug }: { id: string | number; slug?: string }) =>
      portalApi.deleteProduct(id, slug),
    onSuccess: (_, { id, slug }) => {
      queryClient.setQueryData(['products'], (old: Product[] = []) =>
        old.filter(
          (p) =>
            String(p.id) !== String(id) &&
            (!slug || p.slug?.toLowerCase() !== String(slug).toLowerCase())
        )
      );
      success('Product Deleted', 'Bundle permanently removed from catalog.');
    },
    onError: (err: any) => error('Delete Failed', err.message || 'Could not delete product.'),
  });

  const createCategoryMutation = useMutation({
    mutationFn: (newCat: Partial<CategoryItem>) => portalApi.createCategory(newCat),
    onSuccess: (created) => {
      queryClient.setQueryData(['categories'], (old: CategoryItem[] = []) => [created, ...old]);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      success('Category Created', `"${created.name}" is now available for bundles.`);
      setIsCategoryModalOpen(false);
      setCategoryForm({ name: '', slug: '', description: '', count: 0, icon: '✨' });
    },
    onError: (err: any) => error('Category Failed', err.message || 'Could not save category.'),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: (cat: Partial<CategoryItem> & { id?: string; slug?: string }) =>
      portalApi.updateCategory(cat),
    onSuccess: (updated) => {
      queryClient.setQueryData(['categories'], (old: CategoryItem[] = []) =>
        old.map((c) => (c.slug === updated.slug || c.id === updated.id ? { ...c, ...updated } : c))
      );
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      success('Category Updated', `Updated details for "${updated.name || updated.slug}".`);
      setIsCategoryModalOpen(false);
      setEditingCategory(null);
    },
    onError: (err: any) => error('Update Failed', err.message || 'Could not update category.'),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (slugOrId: string) => portalApi.deleteCategory(slugOrId),
    onSuccess: (_, deletedKey) => {
      const lowKey = String(deletedKey || '').toLowerCase();
      queryClient.setQueryData(['categories'], (old: CategoryItem[] = []) =>
        old.filter(
          (c) =>
            (c.slug || '').toLowerCase() !== lowKey &&
            (c.id || '').toLowerCase() !== lowKey
        )
      );
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      success('Category Deleted', 'Category permanently removed from store and admin panel.');
    },
    onError: (err: any) => error('Delete Failed', err.message || 'Could not delete category.'),
  });

  // ==========================================
  // 6. HANDLERS
  // ==========================================
  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setEditTab('basic');

    // Initialize drive files from prod.files, or fallback to prod.google_drive_link
    let initialDriveFiles: Array<{ id: string; name: string; file_url: string }> = [];
    if (prod.files && Array.isArray(prod.files) && prod.files.length > 0) {
      initialDriveFiles = prod.files
        .filter((f) => Boolean(f && (f.file_url || f.name)))
        .map((f, idx) => ({
          id: f.id || `file-${idx + 1}-${Date.now()}`,
          name: f.name || `${prod.name} Part ${idx + 1}`,
          file_url: f.file_url || '',
        }));
    }
    if (initialDriveFiles.length === 0) {
      const fallbackUrl = prod.google_drive_link || '';
      initialDriveFiles = [
        {
          id: `file-1-${Date.now()}`,
          name: `${prod.name} Google Drive Access`,
          file_url: fallbackUrl,
        },
      ];
    }

    const primaryFile = initialDriveFiles[0];
    const driveLink = primaryFile?.file_url || prod.google_drive_link || '';
    const fileName = primaryFile?.name || `${prod.name} Google Drive Access`;

    setEditForm({
      name: prod.name || '',
      slug: prod.slug || '',
      price: prod.price || 99,
      regular_price: prod.regular_price || 999,
      reseller_price: prod.reseller_price || 199,
      reseller_regular_price: prod.reseller_regular_price || 1999,
      status: prod.status || 'publish',
      stock_status: prod.stock_status || 'instock',
      category: prod.categories?.[0] || 'Trending Reels',
      reel_count: prod.reel_count || 1000,
      format: prod.format || 'MP4',
      resolution: prod.resolution || '1080P Full HD (9:16)',
      featured_image: prod.featured_image || '',
      preview_video_url: Array.isArray(prod.preview_video_urls) && prod.preview_video_urls.length > 0
        ? prod.preview_video_urls.join('\n')
        : (prod.preview_video_url || ''),
      preview_video_enabled:
        typeof prod.preview_video_enabled === 'boolean'
          ? prod.preview_video_enabled
          : isGta6AdminProduct(prod),
      gallery_images_text: (prod.gallery_images || []).join('\n'),
      short_description: prod.short_description || '',
      description: prod.description || '',
      product_type: prod.product_type || 'reels_bundle',
      unit_label: prod.unit_label || '',
      format_label: prod.format_label || '',
      spec_badge: prod.spec_badge || '',
      delivery_label: prod.delivery_label || '',
      pricing_plans: Array.isArray(prod.pricing_plans) ? prod.pricing_plans : [],
      features_text: (prod.features || []).join('\n'),
      google_drive_link: driveLink,
      file_name: fileName,
      drive_files: initialDriveFiles,
      is_hot: Boolean(prod.is_hot),
      is_trending: Boolean(prod.is_trending),
      rating: prod.rating || 4.9,
      review_count: prod.review_count || 350,
    });
  };

  const handleAddEditDriveFile = () => {
    setEditForm((prev) => ({
      ...prev,
      drive_files: [
        ...prev.drive_files,
        {
          id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          name: `Part ${prev.drive_files.length + 1}`,
          file_url: '',
        },
      ],
    }));
  };

  const handleRemoveEditDriveFile = (index: number) => {
    setEditForm((prev) => {
      if (prev.drive_files.length <= 1) return prev;
      const updated = prev.drive_files.filter((_, i) => i !== index);
      return {
        ...prev,
        drive_files: updated,
        google_drive_link: updated[0]?.file_url || '',
        file_name: updated[0]?.name || '',
      };
    });
  };

  const handleUpdateEditDriveFile = (index: number, field: 'name' | 'file_url', val: string) => {
    setEditForm((prev) => {
      const updated = [...prev.drive_files];
      updated[index] = { ...updated[index], [field]: val };
      return {
        ...prev,
        drive_files: updated,
        google_drive_link: updated[0]?.file_url || '',
        file_name: updated[0]?.name || '',
      };
    });
  };

  const handleAddCreateDriveFile = () => {
    setCreateForm((prev) => ({
      ...prev,
      drive_files: [
        ...prev.drive_files,
        {
          id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          name: `Part ${prev.drive_files.length + 1}`,
          file_url: '',
        },
      ],
    }));
  };

  const handleRemoveCreateDriveFile = (index: number) => {
    setCreateForm((prev) => {
      if (prev.drive_files.length <= 1) return prev;
      const updated = prev.drive_files.filter((_, i) => i !== index);
      return {
        ...prev,
        drive_files: updated,
        google_drive_link: updated[0]?.file_url || '',
        file_name: updated[0]?.name || '',
      };
    });
  };

  const handleUpdateCreateDriveFile = (index: number, field: 'name' | 'file_url', val: string) => {
    setCreateForm((prev) => {
      const updated = [...prev.drive_files];
      updated[index] = { ...updated[index], [field]: val };
      return {
        ...prev,
        drive_files: updated,
        google_drive_link: updated[0]?.file_url || '',
        file_name: updated[0]?.name || '',
      };
    });
  };

  const handleSaveProductEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const galleryImages = editForm.gallery_images_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const previewUrls = editForm.preview_video_url
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const features = editForm.features_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const validDriveFiles = editForm.drive_files
      .map((f, idx) => ({
        id: f.id || `file-${idx + 1}-${Date.now()}`,
        name: f.name.trim() || `${editForm.name.trim()} Part ${idx + 1}`,
        file_url: f.file_url.trim(),
      }))
      .filter((f) => Boolean(f.file_url));

    if (validDriveFiles.length === 0 && editForm.google_drive_link.trim()) {
      validDriveFiles.push({
        id: editingProduct.files?.[0]?.id || `file-${Date.now()}`,
        name: editForm.file_name.trim() || `${editForm.name.trim()} Google Drive Access`,
        file_url: editForm.google_drive_link.trim(),
      });
    }

    const orderedValidDriveFiles = [
      ...validDriveFiles.filter((f) => Boolean(extractSkillFileIdFromUrl(f.file_url))),
      ...validDriveFiles.filter((f) => !extractSkillFileIdFromUrl(f.file_url)),
    ];
    const primaryDriveLink =
      orderedValidDriveFiles[0]?.file_url || editForm.google_drive_link.trim();

    updateMutation.mutate({
      id: editingProduct.id,
      name: editForm.name.trim(),
      slug: editForm.slug.trim(),
      price: Number(editForm.price),
      regular_price: Number(editForm.regular_price),
      reseller_price: Number(editForm.reseller_price),
      reseller_regular_price: Number(editForm.reseller_regular_price),
      sale_price: Number(editForm.price),
      status: editForm.status,
      stock_status: editForm.stock_status,
      categories: [editForm.category.trim()],
      reel_count: Number(editForm.reel_count),
      format: editForm.format.trim(),
      resolution: editForm.resolution.trim(),
      featured_image: editForm.featured_image.trim(),
      preview_video_url: editForm.preview_video_url.trim(),
      preview_video_urls: previewUrls,
      preview_video_enabled: editForm.preview_video_enabled,
      gallery_images: galleryImages,
      short_description: editForm.short_description.trim(),
      description: editForm.description.trim(),
      features: features.length > 0 ? features : undefined,
      google_drive_link: primaryDriveLink,
      files: orderedValidDriveFiles,
      is_hot: editForm.is_hot,
      is_trending: editForm.is_trending,
      rating: Number(editForm.rating),
      review_count: Number(editForm.review_count),
      product_type: editForm.product_type,
      unit_label: editForm.unit_label.trim(),
      format_label: editForm.format_label.trim(),
      spec_badge: editForm.spec_badge.trim(),
      delivery_label: editForm.delivery_label.trim(),
      pricing_plans: editForm.product_type === 'course' ? editForm.pricing_plans : [],
    });
  };

  const handleDeleteProduct = (prod: Product) => {
    if (confirm(`Permanently delete bundle "${prod.name}"? This cannot be undone.`)) {
      deleteProductMutation.mutate({ id: prod.id, slug: prod.slug });
    }
  };

  const handleGenerateToken = async (fileId: string) => {
    try {
      const res = await portalApi.generateFileToken(fileId);
      setGeneratedTokens((prev) => ({ ...prev, [fileId]: res.download_url }));
      success('Stream Token Issued', 'Valid for 60 minutes for high-speed streaming.');
    } catch {
      error('Token Failed', 'Unable to generate secure download token.');
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(text);
    success('Copied!', 'Link copied to clipboard.');
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCategoryForm({ name: '', slug: '', description: '', count: 0, icon: '✨' });
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat: CategoryItem) => {
    setEditingCategory(cat);
    setCategoryForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      count: cat.count || 0,
      icon: cat.icon || '✨',
    });
    setIsCategoryModalOpen(true);
  };

  const handleCategoryNameChange = (name: string) => {
    const autoSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
    setCategoryForm((prev) => ({
      ...prev,
      name,
      slug: editingCategory ? prev.slug : autoSlug,
    }));
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      error('Missing Name', 'Category name is required.');
      return;
    }

    if (editingCategory) {
      updateCategoryMutation.mutate({
        id: editingCategory.id || editingCategory.slug,
        slug: categoryForm.slug.trim(),
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim(),
        icon: categoryForm.icon?.trim() || '✨',
        count: Number(categoryForm.count || 0),
      });
    } else {
      createCategoryMutation.mutate({
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim(),
        description: categoryForm.description.trim(),
        icon: categoryForm.icon?.trim() || '✨',
        count: Number(categoryForm.count || 0),
      });
    }
  };

  const handleDeleteCategory = (cat: CategoryItem) => {
    const key = cat.slug || cat.id || '';
    if (!key) return;
    if (
      window.confirm(
        `Are you sure you want to permanently delete category "${cat.name}" (/category/${cat.slug}) from your store?\n\nThis will remove it from both the Storefront and the Admin Panel.`
      )
    ) {
      deleteCategoryMutation.mutate(key);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim() || !createForm.price) {
      setAddTab('basic');
      error('Missing Details', 'Bundle name and price are required.');
      return;
    }

    const autoSlug =
      createForm.slug.trim() ||
      createForm.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');

    const galleryImages = createForm.gallery_images_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const previewUrls = createForm.preview_video_url
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const features = createForm.features_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const validDriveFiles = createForm.drive_files
      .map((f, idx) => ({
        id: f.id || `file-${idx + 1}-${Date.now()}`,
        name: f.name.trim() || `${createForm.name.trim()} Part ${idx + 1}`,
        file_url: f.file_url.trim(),
      }))
      .filter((f) => Boolean(f.file_url));

    if (validDriveFiles.length === 0 && createForm.google_drive_link.trim()) {
      validDriveFiles.push({
        id: `file-${Date.now()}`,
        name: createForm.file_name.trim() || `${createForm.name.trim()} Google Drive Access`,
        file_url: createForm.google_drive_link.trim(),
      });
    }

    const primaryDriveLink = validDriveFiles[0]?.file_url || createForm.google_drive_link.trim();

    createMutation.mutate({
      name: createForm.name.trim(),
      slug: autoSlug,
      price: Number(createForm.price),
      regular_price: Number(createForm.regular_price || createForm.price * 5),
      reseller_price: Number(createForm.reseller_price || createForm.price * 2),
      reseller_regular_price: Number(createForm.reseller_regular_price || createForm.price * 10),
      sale_price: Number(createForm.price),
      status: createForm.status,
      stock_status: createForm.stock_status,
      categories: [createForm.category.trim() || 'Trending Reels'],
      reel_count: Number(createForm.reel_count || 1000),
      format: createForm.format.trim() || 'MP4',
      resolution: createForm.resolution.trim() || '1080P Full HD (9:16)',
      featured_image:
        createForm.featured_image.trim() ||
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600',
      preview_video_url: createForm.preview_video_url.trim(),
      preview_video_urls: previewUrls.length > 0 ? previewUrls : undefined,
      preview_video_enabled: createForm.preview_video_enabled,
      gallery_images: galleryImages,
      short_description: createForm.short_description.trim(),
      description: createForm.description.trim(),
      features: features.length > 0 ? features : undefined,
      google_drive_link: primaryDriveLink,
      files: validDriveFiles,
      is_hot: createForm.is_hot,
      is_trending: createForm.is_trending,
      rating: Number(createForm.rating || 5),
      review_count: Number(createForm.review_count || 443),
      product_type: createForm.product_type,
      unit_label: createForm.unit_label.trim(),
      format_label: createForm.format_label.trim(),
      spec_badge: createForm.spec_badge.trim(),
      delivery_label: createForm.delivery_label.trim(),
      pricing_plans: createForm.product_type === 'course' ? createForm.pricing_plans : [],
      downloadable: true,
    });
  };

  // Deduplicated unique products preserving all Drive links
  const uniqueProducts = useMemo(() => dedupeCatalogProducts(products), [products]);

  // Filtered Products for Table
  const filteredProducts = useMemo(() => {
    if (selectedCategoryFilter === 'all') return uniqueProducts;
    return uniqueProducts.filter((p) =>
      p.categories?.some((c) => c.toLowerCase() === selectedCategoryFilter.toLowerCase())
    );
  }, [uniqueProducts, selectedCategoryFilter]);

  // Filtered Categories
  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return categories;
    const q = categorySearch.toLowerCase();
    return categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }, [categories, categorySearch]);

  // Filtered Products for Digital & Drive Tab
  const filteredDriveProducts = useMemo(() => {
    if (!driveTabSearch.trim()) return products;
    const term = driveTabSearch.toLowerCase().trim();
    const normalizedTerm = term.replace(/[\s-_]+/g, '');
    return products.filter((p) => {
      const name = String(p.name || '').toLowerCase();
      const slug = String(p.slug || '').toLowerCase();
      const id = String(p.id || '').toLowerCase();
      const normalizedName = name.replace(/[\s-_]+/g, '');
      const normalizedSlug = slug.replace(/[\s-_]+/g, '');
      return (
        name.includes(term) ||
        slug.includes(term) ||
        id.includes(term) ||
        (normalizedTerm && (normalizedName.includes(normalizedTerm) || normalizedSlug.includes(normalizedTerm)))
      );
    });
  }, [products, driveTabSearch]);

  const resolveStoreMediaUrl = (url?: string) => {
    const clean = String(url || '').trim();
    if (!clean) return 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100';
    if (clean.startsWith('/')) return `https://www.vaultzet.shop${clean}`;
    return clean;
  };

  const isSkillProduct = (slug?: string, id?: string | number, productType?: string) => {
    const s = String(slug || '').trim().toLowerCase();
    const i = String(id || '').trim().toLowerCase();
    return (
      productType === 'software' ||
      s === '3d-tech-explainer' ||
      i === 'rb-3d-tech-explainer'
    );
  };

  const isEditSkill = isSkillProduct(editForm.slug, editingProduct?.id, editForm.product_type);
  const isCreateSkill = createForm.product_type === 'software';

  // ==========================================
  // 7. TABLE COLUMNS
  // ==========================================
  const columns: Column<Product>[] = [
    {
      header: 'Bundle / Product',
      cell: (p) => (
        <div className="flex items-center gap-3">
          <img
            src={resolveStoreMediaUrl(p.featured_image)}
            alt={p.name}
            className="w-12 h-12 rounded-md object-cover border border-zinc-200 shrink-0 shadow-md"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100';
            }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="font-bold text-zinc-950 text-xs truncate max-w-[260px]">{p.name}</h4>
              {p.is_hot && (
                <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 flex items-center gap-0.5">
                  <Flame className="w-2.5 h-2.5" /> HOT
                </span>
              )}
              {p.is_trending && (
                <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                  TRENDING
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-[10px] text-red-600 font-semibold bg-red-50 px-1.5 py-0.5 rounded">
                {p.categories?.join(', ') || 'Bundle'}
              </span>
              <span className="text-[10px] text-zinc-500">•</span>
              <span className="text-[10px] text-zinc-500 font-mono">
                {p.unit_label || (isSkillProduct(p.slug, p.id, p.product_type) ? 'AI Skill File' : `${p.reel_count || 1000}+ Reels`)}
              </span>
              <span className="text-[10px] text-zinc-500">•</span>
              <span className="text-[10px] text-emerald-700 font-semibold">
                {p.spec_badge || p.resolution || '1080P'}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Pricing (Personal / Reseller)',
      cell: (p) => (
        <div className="space-y-0.5">
          <div className="flex items-baseline gap-1.5">
            <span className="font-black text-zinc-950 text-xs">{formatCurrency(p.price)}</span>
            {p.regular_price > p.price && (
              <span className="text-[10px] text-zinc-500 line-through">
                {formatCurrency(p.regular_price)}
              </span>
            )}
            <span className="text-[9px] text-red-600 font-semibold uppercase">Personal</span>
          </div>
          {p.reseller_price ? (
            <div className="flex items-baseline gap-1.5 text-[11px] text-amber-700">
              <span className="font-bold">{formatCurrency(p.reseller_price)}</span>
              {p.reseller_regular_price && (
                <span className="text-[9px] text-zinc-500 line-through">
                  {formatCurrency(p.reseller_regular_price)}
                </span>
              )}
              <span className="text-[9px] text-amber-700 font-semibold uppercase">Reseller</span>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Status',
      cell: (p) => (
        <div className="flex flex-col gap-1">
          <span
            className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider w-fit ${
              p.stock_status === 'instock'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {p.stock_status === 'instock' ? 'In Stock' : 'Out of Stock'}
          </span>
          <span
            className={`px-2 py-0.2 rounded text-[9px] font-bold w-fit ${
              p.status === 'publish'
                ? 'text-zinc-500'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            {p.status === 'publish' ? '● Live' : '○ Draft'}
          </span>
        </div>
      ),
    },
    {
      header: 'Drive Download File',
      cell: (p) => {
        const driveLink = p.google_drive_link || p.files?.[0]?.file_url;
        const count = p.files && p.files.length > 0 ? p.files.length : (driveLink ? 1 : 0);
        return count > 0 ? (
          <div className="flex items-center gap-1.5 text-xs text-emerald-700">
            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="text-[11px] font-medium truncate max-w-[130px]" title={driveLink}>
              {count > 1 ? `${count} Drive Files` : 'Google Drive Ready'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-amber-700">
            <FolderOpen className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span className="text-[11px] text-amber-700">No Link Set</span>
          </div>
        );
      },
    },
    {
      header: 'Actions',
      cell: (p) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleOpenEditProduct(p)}
            className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-700 text-red-600 hover:text-white border border-red-200 transition-all font-bold text-xs flex items-center gap-1.5"
            title="Edit Full Product Page"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Full Page</span>
          </button>
          <a
            href={`https://vaultzet.shop/product/${p.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg bg-zinc-100 text-zinc-700 hover:text-zinc-950 hover:bg-zinc-200 transition-colors"
            title="View Live on Store"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            onClick={() => handleDeleteProduct(p)}
            disabled={deleteProductMutation.isPending}
            className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-50 hover:text-red-700 transition-colors disabled:opacity-50"
            title="Delete Bundle"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Media Storage Quota Card (5 GB hard cap) */}
      <StorageUsageCard />

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-3xl font-black text-zinc-950 tracking-tight">
              Products, Files & Categories
            </h1>
            <span className="px-2.5 py-0.5 rounded text-xs font-black bg-red-50 text-red-600 border border-red-200">
              {products.length} Bundles Active
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-1">
            Complete store catalog management. Edit full product pages, Google Drive delivery files, and all 62 competitor categories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-red-600 hover:bg-red-700 px-4 py-2.5 rounded-md text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Upload New Bundle</span>
          </button>

          <button
            onClick={handleOpenAddCategory}
            className="px-3.5 py-2.5 rounded-md bg-white hover:bg-zinc-100 text-red-600 hover:text-zinc-950 border border-red-200 font-bold text-xs flex items-center gap-2 transition-all"
          >
            <Tag className="w-4 h-4 text-red-600 shrink-0" />
            <span>+ Add Category</span>
          </button>

          {/* Main Tab Switcher */}
          <div className="p-1 rounded-md bg-white border border-zinc-200 flex items-center text-xs font-bold">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'all'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-950'
              }`}
            >
              All Bundles ({products.length})
            </button>
            <button
              onClick={() => setActiveTab('digital')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'digital'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-950'
              }`}
            >
              Digital Files & Drive ({products.length})
            </button>
            <button
              onClick={() => setActiveTab('categories')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'categories'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-950'
              }`}
            >
              Categories ({categories.length})
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: ALL PRODUCTS TABLE */}
      {/* ========================================================= */}
      {activeTab === 'all' && (
        <div className="space-y-4">
          {/* Category Filter Pills Toolbar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            <button
              onClick={() => setSelectedCategoryFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategoryFilter === 'all'
                  ? 'bg-red-600 text-white'
                  : 'bg-white text-zinc-500 hover:text-zinc-950 border border-zinc-200'
              }`}
            >
              All Categories ({products.length})
            </button>
            {categories.slice(0, 15).map((cat) => (
              <button
                key={cat.slug}
                onClick={() => setSelectedCategoryFilter(cat.name)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategoryFilter.toLowerCase() === cat.name.toLowerCase()
                    ? 'bg-red-600 text-white'
                    : 'bg-white text-zinc-500 hover:text-zinc-950 border border-zinc-200'
                }`}
              >
                {cat.name} ({cat.count || 0})
              </button>
            ))}
          </div>

          <DataTable
            columns={columns}
            data={filteredProducts}
            searchKey="name"
            searchPlaceholder="Search all 131 bundles by title, category, format..."
            isLoading={isProductsLoading}
            pageSize={25}
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: DIGITAL FILES & GOOGLE DRIVE ACCESS */}
      {/* ========================================================= */}
      {activeTab === 'digital' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-zinc-950">Google Drive Digital Delivery System</h4>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                All {products.length} active bundles include high-speed Google Drive download access links delivered to buyers upon Cashfree payment.
              </p>
            </div>
            <div className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-md border border-emerald-200 shrink-0 tabular-nums">
              {products.filter((p) => p.google_drive_link || p.files?.length).length} / {products.length} Bundles Configured
            </div>
          </div>

          {/* Search Bar for Digital Files */}
          <div className="relative max-w-sm w-full">
            <input
              type="text"
              placeholder="Search by bundle name, GTA 6, slug..."
              value={driveTabSearch}
              onChange={(e) => setDriveTabSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none transition-colors"
            />
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDriveProducts.map((prod) => {
              const driveLink = prod.google_drive_link || prod.files?.[0]?.file_url;
              const primaryFile = prod.files?.[0];

              return (
                <div
                  key={prod.id}
                  className="p-5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-300 transition-all space-y-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={prod.featured_image || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100'}
                        alt={prod.name}
                        className="w-12 h-12 rounded-md object-cover border border-zinc-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 bg-red-50 px-2 py-0.5 rounded">
                          {prod.categories?.[0] || 'Bundle'}
                        </span>
                        <h3 className="font-bold text-sm text-zinc-950 mt-1 leading-snug truncate">
                          {prod.name}
                        </h3>
                      </div>
                    </div>
                    <span className="text-xs font-black text-emerald-700 shrink-0">
                      {formatCurrency(prod.price)}
                    </span>
                  </div>

                  {/* Google Drive Link Box */}
                  <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-700 flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5 text-amber-700" />
                        <span>Google Drive Link:</span>
                        {prod.files && prod.files.length > 1 && (
                          <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                            {prod.files.length} Files
                          </span>
                        )}
                      </span>
                      {driveLink && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopy(driveLink)}
                            className="text-[11px] text-red-600 hover:text-red-700 font-bold flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedLink === driveLink ? 'Copied!' : 'Copy'}</span>
                          </button>
                          <a
                            href={driveLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-emerald-700 hover:underline font-bold flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Open Drive</span>
                          </a>
                        </div>
                      )}
                    </div>

                    {prod.files && prod.files.length > 1 ? (
                      <div className="space-y-1.5 pt-1">
                        {prod.files.map((f, fIdx) => (
                          <div
                            key={f.id || fIdx}
                            className="p-2 rounded-lg bg-white border border-zinc-200 flex items-center justify-between text-[11px] gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-zinc-900 truncate block">
                                {f.name || `File Part #${fIdx + 1}`}
                              </span>
                              <span className="font-mono text-[10px] text-zinc-500 truncate block">
                                {f.file_url}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => handleCopy(f.file_url)}
                                className="text-[10px] text-red-600 hover:text-red-700 font-bold p-1"
                                title="Copy file URL"
                              >
                                {copiedLink === f.file_url ? 'Copied' : 'Copy'}
                              </button>
                              <a
                                href={f.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-emerald-700 hover:underline font-bold p-1"
                                title="Open Drive link"
                              >
                                Open
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : driveLink ? (
                      <div className="font-mono text-[11px] text-zinc-500 bg-white p-2 rounded-lg truncate border border-zinc-200">
                        {driveLink}
                      </div>
                    ) : (
                      <div className="text-xs text-amber-700 italic bg-amber-50 p-2 rounded-lg border border-amber-200">
                        No Google Drive link configured yet. Click "Edit Full Page" to add one.
                      </div>
                    )}

                    {/* Quick Token Generator for Streaming */}
                    {primaryFile && (
                      <div className="pt-2 border-t border-zinc-200 flex items-center justify-between">
                        <button
                          onClick={() => handleGenerateToken(primaryFile.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-700 text-red-600 hover:text-white border border-red-200 text-[11px] font-bold transition-all flex items-center gap-1"
                        >
                          <Key className="w-3 h-3" />
                          <span>Generate Cloud Token</span>
                        </button>

                        <button
                          onClick={() => handleOpenEditProduct(prod)}
                          className="text-[11px] text-zinc-500 hover:text-zinc-950 font-semibold flex items-center gap-1"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit File Link</span>
                        </button>
                      </div>
                    )}

                    {primaryFile && generatedTokens[primaryFile.id] && (
                      <div className="pt-2 border-t border-zinc-200 text-[11px] space-y-1">
                        <div className="text-zinc-500">Expiring 60-Min Stream URL:</div>
                        <div className="font-mono text-red-600 bg-red-50 p-2 rounded truncate border border-red-200">
                          {generatedTokens[primaryFile.id]}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: CATEGORIES MANAGEMENT (All 62 Competitor Categories) */}
      {/* ========================================================= */}
      {activeTab === 'categories' && (
        <div className="space-y-5">
          <div className="bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-red-200">
            <div>
              <h3 className="text-sm font-black text-zinc-950 flex items-center gap-2">
                <span>All Store Categories ({categories.length})</span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Mirrored from Competitor (ReelsBundles.in)
                </span>
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Manage all 62 categories or add new custom categories. Any category added here immediately appears in product filters and edit modals.
              </p>
            </div>

            <button
              onClick={handleOpenAddCategory}
              className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Category</span>
            </button>
          </div>

          {/* Search Categories */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search categories by name or slug..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none"
              />
            </div>
            <span className="text-xs text-zinc-500 font-semibold">
              Showing {filteredCategories.length} categories
            </span>
          </div>

          {/* Categories Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredCategories.map((cat) => (
              <div
                key={cat.slug}
                className="p-4 rounded-lg bg-white border border-zinc-200 hover:border-red-300 transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="w-9 h-9 rounded-md bg-red-50 text-red-600 border border-red-200 flex items-center justify-center font-bold text-base shadow-xs">
                      {cat.icon || '✨'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {cat.is_custom && (
                        <span className="text-[10px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          Custom
                        </span>
                      )}
                      <span className="text-[11px] font-black text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                        {cat.count || 0} Bundles
                      </span>
                    </div>
                  </div>

                  <h4 className="font-bold text-sm text-zinc-950 mt-2 group-hover:text-red-700 transition-colors">
                    {cat.name}
                  </h4>
                  <div className="font-mono text-[10px] text-zinc-500 mt-0.5 truncate">
                    /{cat.slug}
                  </div>
                  {cat.description && (
                    <p className="text-[11px] text-zinc-500 mt-2 line-clamp-2 leading-relaxed">
                      {cat.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 mt-3 border-t border-zinc-200 flex items-center justify-between gap-2">
                  <a
                    href={`https://vaultzet.shop/shop?cat=${cat.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-zinc-500 hover:text-zinc-950 font-semibold flex items-center gap-1 shrink-0"
                  >
                    <span>View Store</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEditCategory(cat)}
                      className="px-2.5 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-900 hover:text-zinc-950 font-bold text-xs flex items-center gap-1 transition-colors border border-zinc-300"
                      title="Edit Category"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-red-600" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDeleteCategory(cat)}
                      disabled={deleteCategoryMutation.isPending}
                      className="px-2.5 py-1.5 rounded-md bg-red-50 hover:bg-red-50 text-red-700 hover:text-red-700 font-bold text-xs flex items-center gap-1 transition-colors border border-red-200 disabled:opacity-50"
                      title="Delete Category from Store"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: FULL PRODUCT EDIT MODAL */}
      {/* ========================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-zinc-950/45 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-white border border-zinc-200 rounded-lg p-6 sm:p-8 shadow-xl my-8 max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-zinc-200 shrink-0">
              <div className="flex items-center gap-3">
                <img
                  src={resolveStoreMediaUrl(editForm.featured_image)}
                  alt={editForm.name}
                  className="w-12 h-12 rounded-md object-cover border border-zinc-300 shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100';
                  }}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-black text-zinc-950">
                      {isEditSkill ? 'Edit AI Skill File Product' : 'Edit Product Page'}
                    </h2>
                    <span className="text-[10px] font-mono text-red-600 bg-red-50 px-2 py-0.5 rounded">
                      #{editingProduct.id}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Live store URL: <code className="text-red-600">/product/{editForm.slug}</code>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`https://vaultzet.shop/product/${editForm.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <span>Preview Live</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={() => setEditingProduct(null)}
                  className="p-2 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Nav Tabs */}
            <div className="flex items-center gap-2 py-3 border-b border-zinc-200 overflow-x-auto shrink-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setEditTab('basic')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  editTab === 'basic'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                1. Overview & Pricing
              </button>
              <button
                type="button"
                onClick={() => setEditTab('media')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  editTab === 'media'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                2. Media & Preview Video
              </button>
              <button
                type="button"
                onClick={() => setEditTab('details')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  editTab === 'details'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                3. Content & Descriptions
              </button>
              <button
                type="button"
                onClick={() => setEditTab('files')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  editTab === 'files'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                {isEditSkill
                  ? `4. Skill File Download Links (${editForm.drive_files.length})`
                  : `4. Google Drive Download Links (${editForm.drive_files.length})`}
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveProductEdit} className="overflow-y-auto py-5 pr-1 space-y-5 flex-1">
              {/* TAB A: OVERVIEW & PRICING */}
              {editTab === 'basic' && (
                <div className="space-y-4">
                  {/* Name and Slug */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isEditSkill ? 'Skill File Name *' : 'Bundle Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-950 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        URL Slug *
                      </label>
                      <div className="flex items-center rounded-md bg-zinc-50 border border-zinc-200 focus-within:border-red-200 px-3 py-2.5">
                        <span className="text-xs text-zinc-500 font-mono">/product/</span>
                        <input
                          type="text"
                          required
                          value={editForm.slug}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, slug: e.target.value }))}
                          className="w-full bg-transparent text-xs font-mono font-semibold text-red-600 focus:outline-none pl-1"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Category & Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Primary Category *
                      </label>
                      <select
                        value={editForm.category}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, category: e.target.value }))}
                        className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      >
                        {categories.map((c) => (
                          <option key={c.slug} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Visibility Status
                      </label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value as any }))}
                        className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      >
                        <option value="publish">Publish (Visible to Buyers)</option>
                        <option value="draft">Draft (Hidden)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Stock Status
                      </label>
                      <select
                        value={editForm.stock_status}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, stock_status: e.target.value as any }))}
                        className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      >
                        <option value="instock">In Stock</option>
                        <option value="outofstock">Out of Stock</option>
                      </select>
                    </div>
                  </div>

                  {/* Universal Digital Product Type & Labels */}
                  <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-600 mb-1">Product Type</label>
                        <select
                          value={editForm.product_type}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, product_type: e.target.value as any }))}
                          className="w-full px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs font-semibold"
                        >
                          <option value="reels_bundle">Reels Bundle</option>
                          <option value="digital_product">Digital Product</option>
                          <option value="course">Course (Multi-Tier Plans)</option>
                          <option value="ebook">Ebook / PDF</option>
                          <option value="template">Template</option>
                          <option value="software">AI Skill File / Software Tool</option>
                          <option value="printable">Printable</option>
                        </select>
                      </div>
                      <input type="text" placeholder="Unit label (e.g. 12 Modules)" value={editForm.unit_label} onChange={(e) => setEditForm((p) => ({ ...p, unit_label: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-4 sm:mt-5" />
                      <input type="text" placeholder="Format (e.g. PDF + Video)" value={editForm.format_label} onChange={(e) => setEditForm((p) => ({ ...p, format_label: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-0 sm:mt-5" />
                      <input type="text" placeholder="Spec badge (e.g. Lifetime)" value={editForm.spec_badge} onChange={(e) => setEditForm((p) => ({ ...p, spec_badge: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-0 sm:mt-5" />
                      <input type="text" placeholder="Delivery (e.g. Instant Drive)" value={editForm.delivery_label} onChange={(e) => setEditForm((p) => ({ ...p, delivery_label: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-0 sm:mt-5" />
                    </div>
                    {editForm.product_type === 'course' && (
                      <div className="space-y-2 pt-2 border-t border-zinc-200">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-zinc-800">Course Multi-Tier Pricing Plans</span>
                          <button
                            type="button"
                            onClick={() => setEditForm((p) => ({ ...p, pricing_plans: [...(p.pricing_plans || []), { id: `plan_${Date.now()}`, name: 'Pro Plan', price: p.price || 199, regular_price: p.regular_price || 999, badge: '', drive_link_override: '' }] }))}
                            className="px-2.5 py-1 rounded bg-zinc-950 text-white text-[10px] font-bold"
                          >+ Add Plan Tier</button>
                        </div>
                        {(editForm.pricing_plans || []).map((pl, idx) => (
                          <div key={pl.id || idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-2.5 rounded bg-white border border-zinc-200">
                            <input placeholder="Plan Name" value={pl.name} onChange={(e) => { const next = [...editForm.pricing_plans]; next[idx] = { ...pl, name: e.target.value }; setEditForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-xs" />
                            <input type="number" placeholder="Price ₹" value={pl.price} onChange={(e) => { const next = [...editForm.pricing_plans]; next[idx] = { ...pl, price: Number(e.target.value) }; setEditForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-xs font-bold" />
                            <input type="number" placeholder="MRP ₹" value={pl.regular_price || 0} onChange={(e) => { const next = [...editForm.pricing_plans]; next[idx] = { ...pl, regular_price: Number(e.target.value) }; setEditForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-xs" />
                            <input placeholder="Drive Link Override (Optional)" value={pl.drive_link_override || ''} onChange={(e) => { const next = [...editForm.pricing_plans]; next[idx] = { ...pl, drive_link_override: e.target.value }; setEditForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-[11px] font-mono" />
                            <button type="button" onClick={() => setEditForm((p) => ({ ...p, pricing_plans: p.pricing_plans.filter((_, i) => i !== idx) }))} className="px-2 py-1 rounded border border-red-200 text-red-600 text-[11px] font-bold">Remove</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pricing Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {/* Personal License */}
                    <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-red-600 uppercase tracking-wider">
                          Personal License
                        </span>
                        <span className="text-[10px] text-zinc-500">For personal use</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Sale Price (₹) *
                          </label>
                          <input
                            type="number"
                            required
                            min="1"
                            value={editForm.price}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-black text-emerald-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Regular MRP (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={editForm.regular_price}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, regular_price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Reseller License */}
                    <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-700 uppercase tracking-wider">
                          Reseller Commercial License
                        </span>
                        <span className="text-[10px] text-zinc-500">With resale rights</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Reseller Price (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={editForm.reseller_price}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, reseller_price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-black text-amber-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Reseller MRP (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={editForm.reseller_regular_price}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, reseller_regular_price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Badges Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <label className="flex items-center gap-3 p-3 rounded-md bg-zinc-50 border border-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.is_hot}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, is_hot: e.target.checked }))}
                        className="w-4 h-4 rounded text-red-700 bg-white border-zinc-300"
                      />
                      <div>
                        <div className="text-xs font-bold text-zinc-950 flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-red-700" />
                          <span>Show "HOT / Best Seller" Badge</span>
                        </div>
                        <div className="text-[11px] text-zinc-500">Highlights this bundle on shop page</div>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-md bg-zinc-50 border border-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.is_trending}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, is_trending: e.target.checked }))}
                        className="w-4 h-4 rounded text-amber-700 bg-white border-zinc-300"
                      />
                      <div>
                        <div className="text-xs font-bold text-zinc-950 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                          <span>Show "Trending" Badge</span>
                        </div>
                        <div className="text-[11px] text-zinc-500">Adds trending tag on thumbnail</div>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB B: MEDIA & PREVIEW VIDEO */}
              {editTab === 'media' && (
                <ProductMediaFields
                  featuredImage={editForm.featured_image}
                  previewVideoUrl={editForm.preview_video_url}
                  previewVideoEnabled={editForm.preview_video_enabled}
                  galleryImagesText={editForm.gallery_images_text}
                  requireFeaturedImage
                  onChangeFeaturedImage={(url) =>
                    setEditForm((prev) => ({ ...prev, featured_image: url }))
                  }
                  onChangePreviewVideoUrl={(url) =>
                    setEditForm((prev) => ({ ...prev, preview_video_url: url }))
                  }
                  onChangePreviewVideoEnabled={(enabled) =>
                    setEditForm((prev) => ({ ...prev, preview_video_enabled: enabled }))
                  }
                  onChangeGalleryImagesText={(text) =>
                    setEditForm((prev) => ({ ...prev, gallery_images_text: text }))
                  }
                  onNotifySuccess={success}
                  onNotifyError={error}
                />
              )}

              {/* TAB C: CONTENT & DESCRIPTIONS */}
              {editTab === 'details' && (
                <div className="space-y-4">
                  {/* Spec Fields (Adapts for AI Skill File vs Reels Bundle) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isEditSkill ? 'Included Prompts Count' : 'Total Reels Count'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={editForm.reel_count}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, reel_count: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-bold text-red-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isEditSkill ? 'Compatible AI & Output' : 'Resolution'}
                      </label>
                      <input
                        type="text"
                        value={editForm.resolution}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, resolution: e.target.value }))}
                        placeholder={isEditSkill ? 'Claude, ChatGPT & Antigravity · Full HD 60fps Output' : '1080P Full HD'}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isEditSkill ? 'Skill Package Format' : 'Video Format'}
                      </label>
                      <input
                        type="text"
                        value={editForm.format}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, format: e.target.value }))}
                        placeholder={isEditSkill ? 'Skill File + START HERE Guide' : 'MP4'}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Rating & Reviews */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-700 fill-amber-400" />
                        <span>Rating (e.g. 4.9)</span>
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={editForm.rating}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, rating: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-bold text-amber-700 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Total Reviews Count
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={editForm.review_count}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, review_count: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-bold text-zinc-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Short Description */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Short Description (Summary near buy button)
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.short_description}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, short_description: e.target.value }))}
                      placeholder={
                        isEditSkill
                          ? 'Type a topic in Claude, ChatGPT or Antigravity to generate Full HD 60fps 3D explainer Shorts with auto captions, sound effects and camera moves...'
                          : 'High quality viral reels bundle ready to upload on Instagram, YouTube Shorts, and Facebook...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                    />
                  </div>

                  {/* Detailed Description */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Full Detailed Description / HTML Content
                    </label>
                    <textarea
                      rows={4}
                      value={editForm.description}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Write full product overview, what's included, how to use..."
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                    />
                  </div>

                  {/* Features Bullet Points */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5 flex items-center justify-between">
                      <span>Feature Bullet Points (One per line)</span>
                      <span className="text-[10px] text-zinc-500">Rendered with checkmarks</span>
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.features_text}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, features_text: e.target.value }))}
                      placeholder="100% Ready to Post&#10;No Watermark or Logos&#10;Full HD 1080P Resolution&#10;Instant Lifetime Access"
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB D: GOOGLE DRIVE & DIRECT SKILL FILE DELIVERY */}
              {editTab === 'files' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700 space-y-1.5">
                    <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <FolderOpen className="w-4 h-4 text-amber-700" />
                        <span>
                          {isEditSkill
                            ? 'Direct Skill File Upload (No Google Drive Needed)'
                            : 'Customer Download Delivery Links (Multiple Files Supported)'}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                        {editForm.drive_files.filter((f) => String(f.file_url || '').trim()).length}{' '}
                        {isEditSkill ? 'Skill File(s)' : 'Drive File(s)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 leading-relaxed">
                      {isEditSkill
                        ? 'Apni Skill File (.zip / .skill / .pdf / .md — up to 50 MB) seedha yahan upload karein. Google Drive link dene ki zaroorat nahi! Buyer ko Order Success page aur Confirmation Email dono mein direct Download button aur "⚠️ DO NOT Extract After Download" headline milegi.'
                        : 'Ek product ki multiple Google Drive / Mega files yaha add karein (jaise Part 1, Part 2, Bonus Zip). Jab customer Cashfree se payment complete karega, to confirmation page aur download portal par ye saare download links unlock ho jayenge!'}
                    </p>
                    <p className="text-[11px] text-emerald-700 font-bold pt-0.5">
                      🔒 Security: Uploaded skill files private server storage mein safe rehti hain aur sirf verified paid order token se hi download hoti hain.
                    </p>
                  </div>

                  {/* Direct Skill File Upload Dropzone */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50/80 via-white to-red-50/40 border-2 border-dashed border-emerald-400/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Upload className="w-4 h-4 text-emerald-700" />
                          <span className="text-xs font-black text-zinc-950">
                            Upload Skill File Directly from Your Computer
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          Supports <strong>.zip, .skill, .pdf, .md, .txt, .tar.gz</strong> (Max 50 MB) • Direct buyer download without Google Drive
                        </p>
                      </div>

                      <label
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-all shrink-0 ${
                          skillUploading
                            ? 'bg-zinc-300 text-zinc-600 cursor-wait'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                        }`}
                      >
                        <Upload className="w-4 h-4" />
                        <span>
                          {skillUploading
                            ? `Uploading ${skillUploadProgress}%...`
                            : 'Choose Skill File to Upload'}
                        </span>
                        <input
                          type="file"
                          disabled={skillUploading}
                          onChange={(e) => handleUploadSkillFileForEdit(e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {skillUploading && (
                      <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all duration-200"
                          style={{ width: `${skillUploadProgress}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Multiple Files List */}
                  <div className="space-y-3.5">
                    {editForm.drive_files.map((file, idx) => {
                      const uploadedSkillId = extractSkillFileIdFromUrl(file.file_url);
                      return (
                        <div
                          key={file.id || idx}
                          className={`p-4 rounded-lg border space-y-3 transition-colors shadow-sm ${
                            uploadedSkillId
                              ? 'bg-emerald-50/40 border-emerald-300'
                              : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                                  uploadedSkillId
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : isEditSkill
                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                    : 'bg-red-50 text-red-600 border-red-200'
                                }`}
                              >
                                {uploadedSkillId
                                  ? `⬇️ Skill File #${idx + 1} (Download Button)`
                                  : isEditSkill
                                  ? '📖 Setup Guide PDF Link (Separate Button)'
                                  : `Drive File #${idx + 1}`}
                              </span>
                              {uploadedSkillId ? (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Primary Skill Download
                                </span>
                              ) : !isEditSkill && idx === 0 ? (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Primary Download
                                </span>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-2">
                              {uploadedSkillId ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={skillTestingId === uploadedSkillId}
                                    onClick={() =>
                                      handleTestAdminSkillDownload(uploadedSkillId, file.name)
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition-colors disabled:opacity-60"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>
                                      {skillTestingId === uploadedSkillId
                                        ? 'Downloading...'
                                        : 'Test Download'}
                                    </span>
                                  </button>
                                  <label className="px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                                    <Upload className="w-3 h-3" />
                                    <span>Replace</span>
                                    <input
                                      type="file"
                                      disabled={skillUploading}
                                      onChange={(e) => handleUploadSkillFileForEdit(e, idx)}
                                      className="hidden"
                                    />
                                  </label>
                                </>
                              ) : file.file_url ? (
                                <a
                                  href={file.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[11px] font-bold flex items-center gap-1 transition-colors"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Test Link</span>
                                </a>
                              ) : null}
                              {editForm.drive_files.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (uploadedSkillId) {
                                      deleteAdminSkillFile(uploadedSkillId).catch(() => {});
                                    }
                                    handleRemoveEditDriveFile(idx);
                                  }}
                                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors"
                                  title="Remove this file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {uploadedSkillId ? (
                            <div className="px-3.5 py-2.5 rounded-md bg-white border border-emerald-200 flex items-center justify-between gap-2 flex-wrap text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="font-bold text-zinc-900 truncate">
                                  Hosted Privately on Vaultzet Server
                                </span>
                                <code className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded shrink-0">
                                  {uploadedSkillId}
                                </code>
                              </div>
                              <span className="text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded shrink-0">
                                ⚠️ Do Not Extract Headline Active
                              </span>
                            </div>
                          ) : (
                            <div>
                              <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                                {isEditSkill
                                  ? '📖 Setup Guide (PDF) URL (Shows as Separate "Open Setup Guide (PDF)" Button on Success Page & Email)'
                                  : 'Google Drive Folder / Download URL *'}
                              </label>
                              <div className="flex items-center rounded-md bg-white border border-zinc-200 focus-within:border-red-200 px-3 py-2">
                                {isEditSkill ? (
                                  <FileCode className="w-4 h-4 text-indigo-600 mr-2 shrink-0" />
                                ) : (
                                  <FolderOpen className="w-4 h-4 text-amber-700 mr-2 shrink-0" />
                                )}
                                <input
                                  type="text"
                                  value={file.file_url}
                                  onChange={(e) =>
                                    handleUpdateEditDriveFile(idx, 'file_url', e.target.value)
                                  }
                                  placeholder={
                                    isEditSkill
                                      ? 'https://drive.google.com/file/d/... (PDF setup guide link)'
                                      : 'https://drive.google.com/drive/folders/... or upload directly above'
                                  }
                                  className="w-full bg-transparent text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none font-mono"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                              {uploadedSkillId
                                ? 'Download Button File Label'
                                : isEditSkill
                                ? 'Setup Guide (PDF) Button Label'
                                : 'File Display Name / Part Label'}
                            </label>
                            <input
                              type="text"
                              value={file.name}
                              onChange={(e) =>
                                handleUpdateEditDriveFile(idx, 'name', e.target.value)
                              }
                              placeholder={
                                isEditSkill
                                  ? uploadedSkillId
                                    ? 'e.g. 3D Tech Explainer Skill v3.0 (Do Not Extract)'
                                    : 'e.g. Setup Guide PDF (Claude, ChatGPT & Antigravity)'
                                  : idx === 0
                                    ? 'e.g. Part 1: 500+ AI Reels (Google Drive Access)'
                                    : `e.g. Part ${idx + 1}: 500+ Luxury Reels & Bonus Assets`
                              }
                              className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-xs text-zinc-950 focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Another Link / File Button */}
                  <button
                    type="button"
                    onClick={handleAddEditDriveFile}
                    className="w-full py-2.5 rounded-md border border-dashed border-red-300 hover:border-red-500 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-red-600" />
                    <span>
                      {isEditSkill
                        ? '+ Add Setup Guide (PDF) Link (Separate Button)'
                        : '+ Add Another Google Drive Link / File Part'}
                    </span>
                  </button>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-zinc-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="bg-red-600 hover:bg-red-700 px-6 py-2.5 rounded-md text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all disabled:opacity-50"
                >
                  {updateMutation.isPending ? (
                    <span>Saving Changes...</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save All Product Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: ADD / EDIT CATEGORY MODAL */}
      {/* ========================================================= */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white border border-zinc-200 rounded-lg p-6 sm:p-7 shadow-xl">
            <button
              onClick={() => setIsCategoryModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-5">
              <span className="vz-eyebrow block">CATALOG</span>
              <h3 className="font-display text-lg font-bold text-zinc-950 mt-0.5">
                {editingCategory ? 'Edit Category' : 'Create New Category'}
              </h3>
              <p className="text-xs text-zinc-500">
                {editingCategory
                  ? `Updating "${editingCategory.name}"`
                  : 'Add a new niche category for your bundles'}
              </p>
            </div>

            <form onSubmit={handleCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Anime Reels, Crypto & Web3"
                  value={categoryForm.name}
                  onChange={(e) => handleCategoryNameChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  Category Icon / Emoji
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="✨"
                    value={categoryForm.icon || '✨'}
                    onChange={(e) => setCategoryForm((prev) => ({ ...prev, icon: e.target.value }))}
                    className="w-16 text-center px-2 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-lg font-bold text-zinc-950 focus:outline-none shrink-0"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {['✨', '🔥', '🚀', '💎', '🎬', '🤖', '💰', '⚡', '🎮', '🐾', '💪', '👑'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setCategoryForm((prev) => ({ ...prev, icon: em }))}
                        className={`w-8 h-8 rounded-lg text-sm flex items-center justify-center transition-all border ${
                          categoryForm.icon === em
                            ? 'bg-red-50 border-red-200 text-zinc-950 scale-110'
                            : 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  URL Slug *
                </label>
                <div className="flex items-center rounded-md bg-zinc-50 border border-zinc-200 focus-within:border-red-200 px-3 py-2">
                  <span className="text-xs text-zinc-500 font-mono">/category/</span>
                  <input
                    type="text"
                    required
                    placeholder="anime-reels"
                    value={categoryForm.slug}
                    onChange={(e) => setCategoryForm((prev) => ({ ...prev, slug: e.target.value }))}
                    className="w-full bg-transparent text-xs font-mono font-semibold text-red-600 focus:outline-none pl-1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Browse high-converting viral reels in this collection..."
                  value={categoryForm.description}
                  onChange={(e) => setCategoryForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-zinc-200">
                {editingCategory ? (
                  <button
                    type="button"
                    onClick={() => {
                      const catToDelete = editingCategory;
                      setIsCategoryModalOpen(false);
                      handleDeleteCategory(catToDelete);
                    }}
                    className="px-4 py-2 rounded-md bg-red-50 hover:bg-red-50 text-red-700 border border-red-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Category</span>
                  </button>
                ) : <div />}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(false)}
                    className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createCategoryMutation.isPending || updateCategoryMutation.isPending}
                    className="px-5 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg transition-all disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{editingCategory ? 'Update Category' : 'Create Category'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: ADD NEW PRODUCT MODAL (Identical 4-Tab Full Editor) */}
      {/* ========================================================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-zinc-950/45 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-white border border-zinc-200 rounded-lg p-6 sm:p-8 shadow-xl my-8 max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-zinc-200 shrink-0">
              <div className="flex items-center gap-3">
                <img
                  src={
                    editForm.featured_image ||
                    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100'
                  }
                  alt={editForm.name || 'New Product'}
                  className="w-12 h-12 rounded-md object-cover border border-zinc-300 shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100';
                  }}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-black text-zinc-950">
                      Add New Product
                    </h2>
                    <span className="text-[10px] font-mono text-red-600 bg-red-50 px-2 py-0.5 rounded">
                      #new-bundle
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    New store URL: <code className="text-red-600">/product/{editForm.slug || 'bundle-slug'}</code>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Nav Tabs */}
            <div className="flex items-center gap-2 py-3 border-b border-zinc-200 overflow-x-auto shrink-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setAddTab('basic')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  addTab === 'basic'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                1. Overview & Pricing
              </button>
              <button
                type="button"
                onClick={() => setAddTab('media')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  addTab === 'media'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                2. Media & Preview Video
              </button>
              <button
                type="button"
                onClick={() => setAddTab('details')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  addTab === 'details'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                3. Content & Descriptions
              </button>
              <button
                type="button"
                onClick={() => setAddTab('files')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                  addTab === 'files'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-950 bg-zinc-50'
                }`}
              >
                4. Google Drive Download Links ({editForm.drive_files.length})
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleCreateSubmit} className="overflow-y-auto py-5 pr-1 space-y-5 flex-1">
              {/* TAB 1: OVERVIEW & PRICING */}
              {addTab === 'basic' && (
                <div className="space-y-4">
                  {/* Name and Slug */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Bundle Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 2000+ Stop Scrolling Reels Bundle"
                        value={editForm.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          const autoSlug = name
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/(^-|-$)+/g, '');
                          setEditForm((prev) => ({
                            ...prev,
                            name,
                            slug: prev.slug === '' || prev.slug === autoSlug.slice(0, -1) ? autoSlug : prev.slug,
                          }));
                        }}
                        className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-950 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        URL Slug *
                      </label>
                      <div className="flex items-center rounded-md bg-zinc-50 border border-zinc-200 focus-within:border-red-200 px-3 py-2.5">
                        <span className="text-xs text-zinc-500 font-mono">/product/</span>
                        <input
                          type="text"
                          placeholder="stop-scrolling-reels-bundle"
                          value={editForm.slug}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, slug: e.target.value }))}
                          className="w-full bg-transparent text-xs font-mono font-semibold text-red-600 focus:outline-none pl-1"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Category & Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Primary Category *
                      </label>
                      <select
                        value={editForm.category}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, category: e.target.value }))}
                        className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      >
                        {categories.map((c) => (
                          <option key={c.slug} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Visibility Status
                      </label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value as any }))}
                        className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      >
                        <option value="publish">Publish (Visible to Buyers)</option>
                        <option value="draft">Draft (Hidden)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Stock Status
                      </label>
                      <select
                        value={editForm.stock_status}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, stock_status: e.target.value as any }))}
                        className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      >
                        <option value="instock">In Stock</option>
                        <option value="outofstock">Out of Stock</option>
                      </select>
                    </div>
                  </div>

                  {/* Universal Digital Product Type & Labels */}
                  <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-600 mb-1">Product Type</label>
                        <select
                          value={createForm.product_type}
                          onChange={(e) => setCreateForm((prev) => ({ ...prev, product_type: e.target.value as any }))}
                          className="w-full px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs font-semibold"
                        >
                          <option value="reels_bundle">Reels Bundle</option>
                          <option value="digital_product">Digital Product</option>
                          <option value="course">Course (Multi-Tier Plans)</option>
                          <option value="ebook">Ebook / PDF</option>
                          <option value="template">Template</option>
                          <option value="software">AI Skill File / Software Tool</option>
                          <option value="printable">Printable</option>
                        </select>
                      </div>
                      <input type="text" placeholder="Unit label (e.g. 12 Modules)" value={createForm.unit_label} onChange={(e) => setCreateForm((p) => ({ ...p, unit_label: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-4 sm:mt-5" />
                      <input type="text" placeholder="Format (e.g. PDF + Video)" value={createForm.format_label} onChange={(e) => setCreateForm((p) => ({ ...p, format_label: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-0 sm:mt-5" />
                      <input type="text" placeholder="Spec badge (e.g. Lifetime)" value={createForm.spec_badge} onChange={(e) => setCreateForm((p) => ({ ...p, spec_badge: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-0 sm:mt-5" />
                      <input type="text" placeholder="Delivery (e.g. Instant Drive)" value={createForm.delivery_label} onChange={(e) => setCreateForm((p) => ({ ...p, delivery_label: e.target.value }))} className="px-2.5 py-2 rounded bg-white border border-zinc-200 text-xs mt-0 sm:mt-5" />
                    </div>
                    {createForm.product_type === 'course' && (
                      <div className="space-y-2 pt-2 border-t border-zinc-200">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-zinc-800">Course Multi-Tier Pricing Plans</span>
                          <button
                            type="button"
                            onClick={() => setCreateForm((p) => ({ ...p, pricing_plans: [...(p.pricing_plans || []), { id: `plan_${Date.now()}`, name: 'Pro Plan', price: p.price || 199, regular_price: p.regular_price || 999, badge: '', drive_link_override: '' }] }))}
                            className="px-2.5 py-1 rounded bg-zinc-950 text-white text-[10px] font-bold"
                          >+ Add Plan Tier</button>
                        </div>
                        {(createForm.pricing_plans || []).map((pl, idx) => (
                          <div key={pl.id || idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-2.5 rounded bg-white border border-zinc-200">
                            <input placeholder="Plan Name" value={pl.name} onChange={(e) => { const next = [...createForm.pricing_plans]; next[idx] = { ...pl, name: e.target.value }; setCreateForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-xs" />
                            <input type="number" placeholder="Price ₹" value={pl.price} onChange={(e) => { const next = [...createForm.pricing_plans]; next[idx] = { ...pl, price: Number(e.target.value) }; setCreateForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-xs font-bold" />
                            <input type="number" placeholder="MRP ₹" value={pl.regular_price || 0} onChange={(e) => { const next = [...createForm.pricing_plans]; next[idx] = { ...pl, regular_price: Number(e.target.value) }; setCreateForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-xs" />
                            <input placeholder="Drive Link Override (Optional)" value={pl.drive_link_override || ''} onChange={(e) => { const next = [...createForm.pricing_plans]; next[idx] = { ...pl, drive_link_override: e.target.value }; setCreateForm((p) => ({ ...p, pricing_plans: next })); }} className="px-2 py-1 border rounded text-[11px] font-mono" />
                            <button type="button" onClick={() => setCreateForm((p) => ({ ...p, pricing_plans: p.pricing_plans.filter((_, i) => i !== idx) }))} className="px-2 py-1 rounded border border-red-200 text-red-600 text-[11px] font-bold">Remove</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pricing Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {/* Personal License */}
                    <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-red-600 uppercase tracking-wider">
                          Personal License
                        </span>
                        <span className="text-[10px] text-zinc-500">For personal use</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Sale Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={createForm.price}
                            onChange={(e) => {
                              const p = Number(e.target.value);
                              setCreateForm((prev) => ({
                                ...prev,
                                price: p,
                                regular_price: prev.regular_price || p * 5,
                                reseller_price: prev.reseller_price || p * 2,
                                reseller_regular_price: prev.reseller_regular_price || p * 10,
                              }));
                            }}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-black text-emerald-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Regular MRP (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={createForm.regular_price}
                            onChange={(e) => setCreateForm((prev) => ({ ...prev, regular_price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Reseller License */}
                    <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-700 uppercase tracking-wider">
                          Reseller Commercial License
                        </span>
                        <span className="text-[10px] text-zinc-500">With resale rights</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Reseller Price (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={createForm.reseller_price}
                            onChange={(e) => setCreateForm((prev) => ({ ...prev, reseller_price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-black text-amber-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                            Reseller MRP (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={createForm.reseller_regular_price}
                            onChange={(e) => setCreateForm((prev) => ({ ...prev, reseller_regular_price: Number(e.target.value) }))}
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-sm font-semibold text-zinc-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Badges Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <label className="flex items-center gap-3 p-3 rounded-md bg-zinc-50 border border-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.is_hot}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, is_hot: e.target.checked }))}
                        className="w-4 h-4 rounded text-red-700 bg-white border-zinc-300"
                      />
                      <div>
                        <div className="text-xs font-bold text-zinc-950 flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-red-700" />
                          <span>Show "HOT / Best Seller" Badge</span>
                        </div>
                        <div className="text-[11px] text-zinc-500">Highlights this bundle on shop page</div>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-md bg-zinc-50 border border-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.is_trending}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, is_trending: e.target.checked }))}
                        className="w-4 h-4 rounded text-amber-700 bg-white border-zinc-300"
                      />
                      <div>
                        <div className="text-xs font-bold text-zinc-950 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                          <span>Show "Trending" Badge</span>
                        </div>
                        <div className="text-[11px] text-zinc-500">Adds trending tag on thumbnail</div>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 2: MEDIA & PREVIEW VIDEO */}
              {addTab === 'media' && (
                <ProductMediaFields
                  featuredImage={createForm.featured_image}
                  previewVideoUrl={createForm.preview_video_url}
                  previewVideoEnabled={createForm.preview_video_enabled}
                  galleryImagesText={createForm.gallery_images_text}
                  onChangeFeaturedImage={(url) =>
                    setCreateForm((prev) => ({ ...prev, featured_image: url }))
                  }
                  onChangePreviewVideoUrl={(url) =>
                    setCreateForm((prev) => ({ ...prev, preview_video_url: url }))
                  }
                  onChangePreviewVideoEnabled={(enabled) =>
                    setCreateForm((prev) => ({ ...prev, preview_video_enabled: enabled }))
                  }
                  onChangeGalleryImagesText={(text) =>
                    setCreateForm((prev) => ({ ...prev, gallery_images_text: text }))
                  }
                  onNotifySuccess={success}
                  onNotifyError={error}
                />
              )}

              {/* TAB 3: CONTENT & DESCRIPTIONS */}
              {addTab === 'details' && (
                <div className="space-y-4">
                  {/* Reel Count, Resolution, Format */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isCreateSkill ? 'Included Prompts Count' : 'Total Reels Count'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={createForm.reel_count}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, reel_count: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-bold text-red-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isCreateSkill ? 'Compatible AI & Output' : 'Resolution'}
                      </label>
                      <input
                        type="text"
                        value={createForm.resolution}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, resolution: e.target.value }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        {isCreateSkill ? 'Skill Package Format' : 'Video Format'}
                      </label>
                      <input
                        type="text"
                        value={createForm.format}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, format: e.target.value }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-semibold text-zinc-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Rating & Reviews */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-700 fill-amber-400" />
                        <span>Rating (e.g. 5)</span>
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={createForm.rating}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, rating: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-bold text-amber-700 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                        Total Reviews Count
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={createForm.review_count}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, review_count: Number(e.target.value) }))}
                        className="w-full px-3.5 py-2 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-bold text-zinc-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Short Description */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Short Description (Summary near buy button)
                    </label>
                    <textarea
                      rows={2}
                      value={createForm.short_description}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, short_description: e.target.value }))}
                      placeholder="High quality viral reels bundle ready to upload on Instagram, YouTube Shorts, and Facebook..."
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                    />
                  </div>

                  {/* Detailed Description */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Full Detailed Description / HTML Content
                    </label>
                    <textarea
                      rows={4}
                      value={createForm.description}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Write full product overview, what's included, how to use..."
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                    />
                  </div>

                  {/* Features Bullet Points */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5 flex items-center justify-between">
                      <span>Feature Bullet Points (One per line)</span>
                      <span className="text-[10px] text-zinc-500">Rendered with checkmarks</span>
                    </label>
                    <textarea
                      rows={3}
                      value={createForm.features_text}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, features_text: e.target.value }))}
                      placeholder="100% Ready to Post&#10;No Watermark or Logos&#10;Full HD 1080P Resolution&#10;Instant Lifetime Access"
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs text-zinc-900 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: GOOGLE DRIVE & DIGITAL FILE DELIVERY */}
              {addTab === 'files' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700 space-y-1.5">
                    <div className="font-bold flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <FolderOpen className="w-4 h-4 text-amber-700" />
                        <span>Customer Download Delivery Links (Multiple Files Supported)</span>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                        {createForm.drive_files.length} {createForm.drive_files.length === 1 ? 'Drive File' : 'Drive Files'}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Ek product ki multiple Google Drive / Mega files yaha add karein (jaise Part 1, Part 2, Bonus Zip). Jab customer Cashfree se payment complete karega, to confirmation page aur download portal par ye saare download links unlock ho jayenge!
                    </p>
                    <p className="text-[11px] text-emerald-700 font-bold pt-0.5">
                      🔒 Security Guarantee: Download links database me direct secure rehte hain aur payment se pehle kabhi frontend code me expose nahi hote.
                    </p>
                  </div>

                  {/* Multiple Drive Files List */}
                  <div className="space-y-3.5">
                    {createForm.drive_files.map((file, idx) => (
                      <div
                        key={file.id || idx}
                        className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 hover:border-zinc-300 space-y-3 transition-colors shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-red-50 text-red-600 border border-red-200">
                              Drive File #{idx + 1}
                            </span>
                            {idx === 0 && (
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Primary Link
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {file.file_url && (
                              <a
                                href={file.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[11px] font-bold flex items-center gap-1 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Test Link</span>
                              </a>
                            )}
                            {createForm.drive_files.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCreateDriveFile(idx)}
                                className="p-1.5 rounded-lg bg-red-50 hover:bg-red-50 text-red-700 border border-red-200 hover:border-red-200 transition-colors"
                                title="Remove this file link"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                            Google Drive Folder / Download URL *
                          </label>
                          <div className="flex items-center rounded-md bg-white border border-zinc-200 focus-within:border-red-200 px-3 py-2">
                            <FolderOpen className="w-4 h-4 text-amber-700 mr-2 shrink-0" />
                            <input
                              type="url"
                              value={file.file_url}
                              onChange={(e) => handleUpdateCreateDriveFile(idx, 'file_url', e.target.value)}
                              placeholder="https://drive.google.com/drive/folders/... or https://mega.nz/..."
                              className="w-full bg-transparent text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                            File Display Name / Part Label
                          </label>
                          <input
                            type="text"
                            value={file.name}
                            onChange={(e) => handleUpdateCreateDriveFile(idx, 'name', e.target.value)}
                            placeholder={
                              isEditSkill
                                ? idx === 0
                                  ? 'e.g. 3D Tech Explainer Skill v3.0 + Installer + START HERE Guide'
                                  : `e.g. Bonus File #${idx + 1}: 17 Ready Prompts & Updates`
                                : idx === 0
                                  ? 'e.g. Part 1: 500+ AI Reels (Google Drive Access)'
                                  : `e.g. Part ${idx + 1}: 500+ Luxury Reels & Bonus Assets`
                            }
                            className="w-full px-3 py-2 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-xs text-zinc-950 focus:outline-none"
                          />
                        </div>

                        {file.file_url && (
                          <div className="px-3 py-2 rounded-md bg-white border border-zinc-200 flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-2 truncate pr-2">
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span className="font-mono text-red-600 truncate">
                                {file.file_url}
                              </span>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                              Ready
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Add Another Drive Link Button */}
                  <button
                    type="button"
                    onClick={handleAddCreateDriveFile}
                    className="w-full py-2.5 rounded-md border border-dashed border-red-300 hover:border-red-500 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-red-600" />
                    <span>+ Add Another Google Drive Link / File Part</span>
                  </button>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-zinc-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="bg-red-600 hover:bg-red-700 px-6 py-2.5 rounded-md text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all disabled:opacity-50"
                >
                  {createMutation.isPending ? (
                    <span>Publishing Bundle...</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Publish New Product to Store</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
