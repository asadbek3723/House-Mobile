import { Link } from "react-router-dom";
import { Facebook, Instagram, Twitter, Youtube, Mail, Phone, MapPin } from "lucide-react";

export const Footer = () => {
    return (
        <footer className="bg-muted/30 border-t border-border mt-auto pt-12 pb-8 px-4 md:px-6">
            <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">

                {/* Brand Section */}
                <div className="space-y-6">
                    <Link to="/" className="flex items-center gap-3 group">
                        <img src="/logo-black.png" alt="Logo" className="h-10 w-10 dark:hidden object-contain group-hover:scale-110 transition-transform" />
                        <img src="/logo-white.png" alt="Logo" className="h-10 w-10 hidden dark:block object-contain group-hover:scale-110 transition-transform" />
                        <span className="text-xl font-black tracking-tighter uppercase">House Mobile</span>
                    </Link>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        Sizning gadjetlar olamidagi ishonchli yo'ldoshingiz. Eng so'nggi texnologiyalar va sifatli aksessuarlar markazi.
                    </p>
                    <div className="flex items-center gap-4">
                        <a href="https://instagram.com/housemobile" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-background border hover:border-primary hover:text-primary transition-all">
                            <Instagram className="h-4 w-4" />
                        </a>
                        <a href="https://facebook.com/housemobile" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-background border hover:border-primary hover:text-primary transition-all">
                            <Facebook className="h-4 w-4" />
                        </a>
                        <a href="https://twitter.com/housemobile" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-background border hover:border-primary hover:text-primary transition-all">
                            <Twitter className="h-4 w-4" />
                        </a>
                        <a href="https://youtube.com/housemobile" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-background border hover:border-primary hover:text-primary transition-all">
                            <Youtube className="h-4 w-4" />
                        </a>
                    </div>
                </div>

                {/* Quick Links */}
                <div>
                    <h4 className="text-sm font-black uppercase tracking-widest mb-6">Xaridorlar uchun</h4>
                    <ul className="space-y-4">
                        <li><Link to="/products" className="text-sm text-muted-foreground hover:text-primary transition-colors">Barcha mahsulotlar</Link></li>
                        <li><Link to="/cart" className="text-sm text-muted-foreground hover:text-primary transition-colors">Savat</Link></li>
                        <li><Link to="/favorites" className="text-sm text-muted-foreground hover:text-primary transition-colors">Sevimlilar</Link></li>
                        <li><Link to="/my-orders" className="text-sm text-muted-foreground hover:text-primary transition-colors">Buyurtmalarim</Link></li>
                    </ul>
                </div>

                {/* Company Info */}
                <div>
                    <h4 className="text-sm font-black uppercase tracking-widest mb-6">Kompaniya</h4>
                    <ul className="space-y-4">
                        <li><Link to="/about" className="text-sm text-muted-foreground hover:text-primary transition-colors">Biz haqimizda</Link></li>
                        <li><Link to="/contact" className="text-sm text-muted-foreground hover:text-primary transition-colors">Bog'lanish</Link></li>
                        <li><Link to="/bloggers" className="text-sm text-muted-foreground hover:text-primary transition-colors">Bloggerlar uchun</Link></li>
                        <li><Link to="/advertising" className="text-sm text-muted-foreground hover:text-primary transition-colors">Reklama</Link></li>
                    </ul>
                </div>

                {/* Contact Info */}
                <div>
                    <h4 className="text-sm font-black uppercase tracking-widest mb-6">Kontaktlar</h4>
                    <ul className="space-y-4">
                        <li className="flex items-start gap-3">
                            <MapPin className="h-5 w-5 text-primary shrink-0" />
                            <span className="text-sm text-muted-foreground">Toshkent sh., Yunusobod tumani, Markaz-4</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <Phone className="h-5 w-5 text-primary shrink-0" />
                            <span className="text-sm text-muted-foreground">+998 90 123 45 67</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <Mail className="h-5 w-5 text-primary shrink-0" />
                            <span className="text-sm text-muted-foreground">info@house-mobile.uz</span>
                        </li>
                    </ul>
                </div>

            </div>

            <div className="max-w-7xl mx-auto border-t border-border mt-12 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                <p className="text-xs text-muted-foreground font-medium">
                    © {new Date().getFullYear()} House Mobile. Barcha huquqlar himoyalangan.
                </p>
                <div className="flex items-center gap-6">
                    <Link to="/copyright" className="text-[10px] uppercase font-bold text-muted-foreground hover:text-primary">Maxfiylik siyosati</Link>
                    <Link to="/copyright" className="text-[10px] uppercase font-bold text-muted-foreground hover:text-primary">Foydalanish shartlari</Link>
                </div>
            </div>
        </footer>
    );
};
